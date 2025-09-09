import json
import asyncio
from typing import Dict, List, Set
from fastapi import WebSocket, WebSocketDisconnect
from sqlmodel import Session, select
from datetime import datetime

from .database import engine
from .models import User, Room, Message, MessageType
from .auth import verify_token
from .schemas import WSMessage
from .services.command_service import CommandService

class ConnectionManager:
    def __init__(self):
        # Active connections: {user_id: websocket}
        self.active_connections: Dict[int, WebSocket] = {}
        # Room subscriptions: {room_id: set of user_ids}
        self.room_subscriptions: Dict[int, Set[int]] = {}
        # User rooms: {user_id: set of room_ids}
        self.user_rooms: Dict[int, Set[int]] = {}
        # Typing indicators: {room_id: set of user_ids}
        self.typing_users: Dict[int, Set[int]] = {}

    async def connect(self, websocket: WebSocket, token: str):
        """Connect user via WebSocket with JWT authentication"""
        try:
            token_data = verify_token(token)
            
            with Session(engine) as session:
                statement = select(User).where(User.nickname == token_data.nickname)
                user = session.exec(statement).first()
                
                if not user or not user.is_active:
                    await websocket.close(code=4001, reason="Invalid user")
                    return
                
                await websocket.accept()
                self.active_connections[user.id] = websocket
                
                user.status = "online"
                user.last_seen = datetime.utcnow()
                session.add(user)
                session.commit()
                
                general_room = session.exec(select(Room).where(Room.name == "general")).first()
                if general_room:
                    await self.join_room(user.id, general_room.id)
                
                await self.broadcast_user_status(user.id, "online")
                
                print(f"User {user.nickname} connected via WebSocket")
                
        except Exception as e:
            print(f"WebSocket connection error: {e}")
            try:
                await websocket.close(code=4000, reason="Authentication failed")
            except:
                pass  # WebSocket might already be closed

    async def disconnect(self, websocket: WebSocket):
        """Disconnect user and cleanup"""
        user_id = None
        
        # Find user by websocket
        for uid, ws in self.active_connections.items():
            if ws == websocket:
                user_id = uid
                break
        
        if not user_id:
            print("No user found for WebSocket during disconnect")
            return
        
        # Remove from active connections
        del self.active_connections[user_id]
        
        # Remove from all room subscriptions
        for room_id in list(self.user_rooms.get(user_id, set())):
            await self.leave_room(user_id, room_id)
        
        # Update user status to offline
        with Session(engine) as session:
            user = session.get(User, user_id)
            if user:
                user.status = "offline"
                user.last_seen = datetime.utcnow()
                session.add(user)
                session.commit()
                
                # Notify others about user leaving
                await self.broadcast_user_status(user_id, "offline")
                
                print(f"User {user.nickname} disconnected")

    async def join_room(self, user_id: int, room_id: int):
        """Add user to room subscription"""
        if room_id not in self.room_subscriptions:
            self.room_subscriptions[room_id] = set()
        
        if user_id not in self.user_rooms:
            self.user_rooms[user_id] = set()
        
        self.room_subscriptions[room_id].add(user_id)
        self.user_rooms[user_id].add(room_id)
        
        # Send join confirmation
        if user_id in self.active_connections:
            await self.active_connections[user_id].send_text(json.dumps({
                "type": "room_joined",
                "room_id": room_id,
                "message": f"Joined room {room_id}"
            }))

    async def leave_room(self, user_id: int, room_id: int):
        """Remove user from room subscription"""
        if room_id in self.room_subscriptions:
            self.room_subscriptions[room_id].discard(user_id)
            
            if not self.room_subscriptions[room_id]:
                del self.room_subscriptions[room_id]
        
        if user_id in self.user_rooms:
            self.user_rooms[user_id].discard(room_id)
            
            if not self.user_rooms[user_id]:
                del self.user_rooms[user_id]

    async def send_personal_message(self, message: str, websocket: WebSocket):
        """Send message to specific websocket"""
        try:
            await websocket.send_text(message)
        except:
            # Connection might be closed
            pass

    async def broadcast_to_room(self, room_id: int, message: str, exclude_user: int = None):
        """Broadcast message to all users in a room"""
        if room_id not in self.room_subscriptions:
            return
        
        disconnected_users = []
        
        for user_id in self.room_subscriptions[room_id]:
            if exclude_user and user_id == exclude_user:
                continue
                
            if user_id in self.active_connections:
                try:
                    await self.active_connections[user_id].send_text(message)
                except:
                    disconnected_users.append(user_id)
        
        # Clean up disconnected users
        for user_id in disconnected_users:
            await self.leave_room(user_id, room_id)

    async def broadcast_user_status(self, user_id: int, status: str):
        """Broadcast user status change to all connected users"""
        with Session(engine) as session:
            user = session.get(User, user_id)
            if not user:
                return
            
            message = json.dumps({
                "type": "user_status",
                "user_id": user_id,
                "nickname": user.nickname,
                "status": status,
                "timestamp": datetime.utcnow().isoformat()
            })
            
            # Send to all connected users
            disconnected_users = []
            for uid, websocket in self.active_connections.items():
                if uid != user_id:  # Don't send to the user themselves
                    try:
                        await websocket.send_text(message)
                    except:
                        disconnected_users.append(uid)
            
            # Clean up disconnected users
            for uid in disconnected_users:
                if uid in self.active_connections:
                    del self.active_connections[uid]

    async def handle_message(self, data: str, websocket: WebSocket):
        """Handle incoming WebSocket message"""
        try:
            # Find user by websocket
            user_id = None
            for uid, ws in self.active_connections.items():
                if ws == websocket:
                    user_id = uid
                    break
            
            if not user_id:
                return
            
            # Parse message
            message_data = json.loads(data)
            ws_message = WSMessage(**message_data)
            
            with Session(engine) as session:
                user = session.get(User, user_id)
                if not user:
                    return
                
                if ws_message.type == "message":
                    await self.handle_chat_message(ws_message, user, session)
                elif ws_message.type == "join_room":
                    await self.handle_join_room(ws_message, user, session)
                elif ws_message.type == "leave_room":
                    await self.handle_leave_room(ws_message, user, session)
                elif ws_message.type == "typing":
                    await self.handle_typing(ws_message, user)
                elif ws_message.type == "command":
                    await self.handle_command(ws_message, user, session)
                elif ws_message.type == "direct_message":
                    await self.handle_direct_message(ws_message, user, session)
                    
        except Exception as e:
            print(f"Error handling WebSocket message: {e}")
            await websocket.send_text(json.dumps({
                "type": "error",
                "message": "Failed to process message"
            }))

    async def handle_chat_message(self, ws_message: WSMessage, user: User, session: Session):
        """Handle regular chat message"""
        if not ws_message.content or not ws_message.room_id:
            return
        
        # Create message in database
        message = Message(
            content=ws_message.content,
            sender_id=user.id,
            room_id=ws_message.room_id,
            message_type=MessageType.TEXT
        )
        
        session.add(message)
        session.commit()
        session.refresh(message)
        
        # Broadcast to room
        response = json.dumps({
            "type": "message",
            "message_id": message.id,
            "content": message.content,
            "sender_id": user.id,
            "sender_nickname": user.nickname,
            "room_id": message.room_id,
            "timestamp": message.created_at.isoformat(),
            "message_type": message.message_type
        })
        
        await self.broadcast_to_room(ws_message.room_id, response)

    async def handle_join_room(self, ws_message: WSMessage, user: User, session: Session):
        """Handle user joining a room"""
        if not ws_message.room_id:
            return
        
        room = session.get(Room, ws_message.room_id)
        if not room:
            return
        
        await self.join_room(user.id, ws_message.room_id)
        
        # Create system message
        system_message = Message(
            content=f"{user.nickname} joined the room",
            sender_id=user.id,
            room_id=ws_message.room_id,
            message_type=MessageType.SYSTEM
        )
        
        session.add(system_message)
        session.commit()
        
        # Broadcast join message
        response = json.dumps({
            "type": "system_message",
            "content": f"{user.nickname} joined the room",
            "room_id": ws_message.room_id,
            "timestamp": system_message.created_at.isoformat()
        })
        
        await self.broadcast_to_room(ws_message.room_id, response)

    async def handle_leave_room(self, ws_message: WSMessage, user: User, session: Session):
        """Handle user leaving a room"""
        if not ws_message.room_id:
            return
        
        await self.leave_room(user.id, ws_message.room_id)
        
        # Create system message
        system_message = Message(
            content=f"{user.nickname} left the room",
            sender_id=user.id,
            room_id=ws_message.room_id,
            message_type=MessageType.SYSTEM
        )
        
        session.add(system_message)
        session.commit()
        
        # Broadcast leave message
        response = json.dumps({
            "type": "system_message",
            "content": f"{user.nickname} left the room",
            "room_id": ws_message.room_id,
            "timestamp": system_message.created_at.isoformat()
        })
        
        await self.broadcast_to_room(ws_message.room_id, response, exclude_user=user.id)

    async def handle_typing(self, ws_message: WSMessage, user: User):
        """Handle typing indicator"""
        if not ws_message.room_id:
            return
        
        if ws_message.room_id not in self.typing_users:
            self.typing_users[ws_message.room_id] = set()
        
        self.typing_users[ws_message.room_id].add(user.id)
        
        # Broadcast typing indicator
        response = json.dumps({
            "type": "typing",
            "user_id": user.id,
            "nickname": user.nickname,
            "room_id": ws_message.room_id,
            "is_typing": True
        })
        
        await self.broadcast_to_room(ws_message.room_id, response, exclude_user=user.id)
        
        # Remove typing indicator after 3 seconds
        await asyncio.sleep(3)
        if ws_message.room_id in self.typing_users:
            self.typing_users[ws_message.room_id].discard(user.id)
            
            response = json.dumps({
                "type": "typing",
                "user_id": user.id,
                "nickname": user.nickname,
                "room_id": ws_message.room_id,
                "is_typing": False
            })
            
            await self.broadcast_to_room(ws_message.room_id, response, exclude_user=user.id)

    async def handle_command(self, ws_message: WSMessage, user: User, session: Session):
        """Handle chat commands"""
        if not ws_message.content:
            return
        
        try:
            result = await CommandService.process_command(
                ws_message.content, 
                user, 
                ws_message.room_id or 1,  # Default to room 1 if not specified
                session
            )
            
            if result.get("error"):
                # Send error response to user
                error_response = json.dumps({
                    "type": "command_error",
                    "content": result["error"],
                    "room_id": ws_message.room_id
                })
                await self.send_personal_message(error_response, self.active_connections[user.id])
            
            elif result.get("broadcast"):
                # Broadcast action messages to room
                broadcast_response = json.dumps({
                    "type": "system_message",
                    "content": result["content"],
                    "user_id": result["user_id"],
                    "room_id": result["room_id"],
                    "timestamp": datetime.utcnow().isoformat()
                })
                await self.broadcast_to_room(result["room_id"], broadcast_response)
            
            elif result.get("type") == "clear_chat":
                # Send clear chat command to user
                clear_response = json.dumps({
                    "type": "clear_chat",
                    "room_id": ws_message.room_id
                })
                await self.send_personal_message(clear_response, self.active_connections[user.id])
            
            else:
                # Send command response to user
                response = json.dumps({
                    "type": "command_response",
                    "content": result.get("content", "Command executed successfully"),
                    "room_id": ws_message.room_id,
                    "is_system": result.get("is_system", True),
                    "timestamp": datetime.utcnow().isoformat()
                })
                await self.send_personal_message(response, self.active_connections[user.id])
                
        except Exception as e:
            print(f"Error processing command: {e}")
            error_response = json.dumps({
                "type": "command_error",
                "content": f"Command processing failed: {str(e)}",
                "room_id": ws_message.room_id
            })
            await self.send_personal_message(error_response, self.active_connections[user.id])

    async def handle_direct_message(self, ws_message: WSMessage, user: User, session: Session):
        """Handle direct messages between users"""
        if not ws_message.content or not ws_message.target_user:
            return
        
        # Find target user
        target_user = session.exec(select(User).where(User.nickname == ws_message.target_user)).first()
        if not target_user or target_user.id not in self.active_connections:
            response = json.dumps({
                "type": "error",
                "message": f"User {ws_message.target_user} is not online"
            })
            await self.send_personal_message(response, self.active_connections[user.id])
            return
        
        # Send DM to target user
        dm_response = json.dumps({
            "type": "direct_message",
            "content": ws_message.content,
            "from_user": user.nickname,
            "from_user_id": user.id,
            "timestamp": datetime.utcnow().isoformat()
        })
        
        await self.send_personal_message(dm_response, self.active_connections[target_user.id])
        
        # Confirm to sender
        confirm_response = json.dumps({
            "type": "dm_sent",
            "content": ws_message.content,
            "to_user": target_user.nickname,
            "timestamp": datetime.utcnow().isoformat()
        })
        
        await self.send_personal_message(confirm_response, self.active_connections[user.id])
