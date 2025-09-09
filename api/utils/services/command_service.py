import re
import asyncio
from typing import Dict, Any, Optional, List
from datetime import datetime
from sqlmodel import Session, select

from ..models import User, Room, Message, CommandLog, MessageType
from ..services.user_service import UserService


class CommandService:
    """Service class for handling chat commands"""

    @staticmethod
    async def process_command(
        command_text: str, user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Process a chat command and return response"""

        # Parse command
        parts = command_text.strip().split()
        if not parts or not parts[0].startswith("/"):
            return {"error": "Invalid command format"}

        command = parts[0][1:].lower()  # Remove '/' and convert to lowercase
        args = parts[1:] if len(parts) > 1 else []

        # Log command usage
        CommandService._log_command(user.id, command, " ".join(args), room_id, session)

        # Route to appropriate command handler
        handlers = {
            "help": CommandService._handle_help,
            "whoami": CommandService._handle_whoami,
            "time": CommandService._handle_time,
            "ping": CommandService._handle_ping,
            "users": CommandService._handle_users,
            "rooms": CommandService._handle_rooms,
            "stats": CommandService._handle_stats,
            "clear": CommandService._handle_clear,
            "me": CommandService._handle_me_action,
            "roll": CommandService._handle_roll,
            "flip": CommandService._handle_flip,
        }

        if command in handlers:
            try:
                result = await handlers[command](args, user, room_id, session)
                CommandService._log_command_success(user.id, command, room_id, session)
                return result
            except Exception as e:
                CommandService._log_command_error(
                    user.id, command, str(e), room_id, session
                )
                return {"error": f"Command failed: {str(e)}"}
        else:
            return {
                "error": f"Unknown command: /{command}. Type /help for available commands."
            }

    @staticmethod
    def _log_command(
        user_id: int, command: str, parameters: str, room_id: int, session: Session
    ):
        """Log command usage"""
        log_entry = CommandLog(
            user_id=user_id,
            command=command,
            parameters=parameters,
            room_id=room_id,
            success=True,  # Will be updated if command fails
        )
        session.add(log_entry)
        session.commit()

    @staticmethod
    def _log_command_success(
        user_id: int, command: str, room_id: int, session: Session
    ):
        """Mark command as successful"""
        # Command was already logged as successful by default
        pass

    @staticmethod
    def _log_command_error(
        user_id: int, command: str, error: str, room_id: int, session: Session
    ):
        """Log command error"""
        # Find the most recent command log entry and update it
        statement = (
            select(CommandLog)
            .where(
                CommandLog.user_id == user_id,
                CommandLog.command == command,
                CommandLog.room_id == room_id,
            )
            .order_by(CommandLog.executed_at.desc())
            .limit(1)
        )

        log_entry = session.exec(statement).first()
        if log_entry:
            log_entry.success = False
            log_entry.error_message = error
            session.add(log_entry)
            session.commit()

    @staticmethod
    async def _handle_help(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /help command"""
        help_text = """
**Available Commands:**
• `/help` - Show this help message
• `/whoami [user]` - Show information about yourself or another user
• `/time` - Show current server time
• `/ping` - Check your connection latency
• `/users` - List online users in current room
• `/rooms` - List available rooms
• `/stats` - Show your statistics
• `/clear` - Clear your chat history (client-side)
• `/me <action>` - Perform an action (e.g., /me waves)
• `/roll [sides]` - Roll a dice (default 6 sides)
• `/flip` - Flip a coin
        """.strip()

        return {"type": "command_response", "content": help_text, "is_system": True}

    @staticmethod
    async def _handle_whoami(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /whoami command"""
        target_user = user

        if args:
            # Look up another user
            target_nickname = args[0].lstrip("@")  # Remove @ if present
            statement = select(User).where(
                User.nickname == target_nickname, User.is_active == True
            )
            found_user = session.exec(statement).first()

            if not found_user:
                return {
                    "type": "command_response",
                    "content": f"User '{target_nickname}' not found.",
                    "is_error": True,
                }
            target_user = found_user

        # Get user stats
        stats = UserService.get_user_stats(target_user.id, session)

        info_text = f"""
**User Information: {target_user.nickname}**
• Age Group: {target_user.age_group}
• Status: {target_user.status.title()}
• Messages Sent: {stats.get('message_count', 0)}
• Friends: {stats.get('friend_count', 0)}
• Rooms Created: {stats.get('rooms_created', 0)}
• Days Since Joined: {stats.get('days_since_joined', 0)}
• Last Seen: {target_user.last_seen.strftime('%Y-%m-%d %H:%M:%S')}
        """.strip()

        return {"type": "command_response", "content": info_text, "is_system": True}

    @staticmethod
    async def _handle_time(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /time command"""
        current_time = datetime.utcnow()
        time_text = (
            f"**Current Server Time:** {current_time.strftime('%Y-%m-%d %H:%M:%S UTC')}"
        )

        return {"type": "command_response", "content": time_text, "is_system": True}

    @staticmethod
    async def _handle_ping(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /ping command"""
        # Simulate network latency check
        start_time = datetime.utcnow()
        await asyncio.sleep(0.001)  # Simulate small delay
        end_time = datetime.utcnow()

        latency = (end_time - start_time).total_seconds() * 1000
        ping_text = f"**Pong!** Latency: {latency:.1f}ms"

        return {"type": "command_response", "content": ping_text, "is_system": True}

    @staticmethod
    async def _handle_users(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /users command"""
        online_users = UserService.get_online_users(session)

        if not online_users:
            return {
                "type": "command_response",
                "content": "No users currently online.",
                "is_system": True,
            }

        user_list = []
        for u in online_users:
            status_emoji = {
                "online": "🟢",
                "busy": "🔴",
                "idle": "🟡",
                "offline": "⚫",
            }.get(u.status, "⚫")

            user_list.append(f"{status_emoji} {u.nickname} ({u.age_group})")

        users_text = f"**Online Users ({len(online_users)}):**\n" + "\n".join(user_list)

        return {"type": "command_response", "content": users_text, "is_system": True}

    @staticmethod
    async def _handle_rooms(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /rooms command"""
        statement = select(Room).order_by(Room.name)
        rooms = session.exec(statement).all()

        if not rooms:
            return {
                "type": "command_response",
                "content": "No rooms available.",
                "is_system": True,
            }

        room_list = []
        for room in rooms:
            # Count messages in room (as activity indicator)
            message_count = len(
                session.exec(select(Message).where(Message.room_id == room.id)).all()
            )
            creator = session.get(User, room.creator_id)
            creator_name = creator.nickname if creator else "Unknown"

            room_info = f"#{room.name}"
            if room.description:
                room_info += f" - {room.description}"
            room_info += f" (Created by {creator_name}, {message_count} messages)"

            room_list.append(room_info)

        rooms_text = f"**Available Rooms ({len(rooms)}):**\n" + "\n".join(room_list)

        return {"type": "command_response", "content": rooms_text, "is_system": True}

    @staticmethod
    async def _handle_stats(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /stats command"""
        stats = UserService.get_user_stats(user.id, session)

        # Get command usage stats
        command_count = len(
            session.exec(select(CommandLog).where(CommandLog.user_id == user.id)).all()
        )

        stats_text = f"""
**Your Statistics:**
• Messages Sent: {stats.get('message_count', 0)}
• Commands Used: {command_count}
• Friends: {stats.get('friend_count', 0)}
• Rooms Created: {stats.get('rooms_created', 0)}
• Account Age: {stats.get('days_since_joined', 0)} days
• Current Status: {user.status.title()}
        """.strip()

        return {"type": "command_response", "content": stats_text, "is_system": True}

    @staticmethod
    async def _handle_clear(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /clear command"""
        return {
            "type": "clear_chat",
            "content": "Chat history cleared (client-side only).",
            "is_system": True,
        }

    @staticmethod
    async def _handle_me_action(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /me command for actions"""
        if not args:
            return {
                "type": "command_response",
                "content": "Usage: /me <action> (e.g., /me waves hello)",
                "is_error": True,
            }

        action_text = " ".join(args)

        # Create action message in database
        action_message = Message(
            content=f"*{user.nickname} {action_text}*",
            sender_id=user.id,
            room_id=room_id,
            message_type=MessageType.SYSTEM,
        )

        session.add(action_message)
        session.commit()

        return {
            "type": "action_message",
            "content": f"*{user.nickname} {action_text}*",
            "user_id": user.id,
            "room_id": room_id,
            "broadcast": True,
        }

    @staticmethod
    async def _handle_roll(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /roll command"""
        import random

        sides = 6  # Default
        if args:
            try:
                sides = int(args[0])
                if sides < 2 or sides > 100:
                    return {
                        "type": "command_response",
                        "content": "Dice must have between 2 and 100 sides.",
                        "is_error": True,
                    }
            except (ValueError, TypeError):
                return {
                    "type": "command_response",
                    "content": "Invalid number of sides. Usage: /roll [sides] (e.g., /roll 6)",
                    "is_error": True,
                }

        result = random.randint(1, sides)
        roll_text = f"🎲 {user.nickname} rolled a {result} (1-{sides})"

        roll_message = Message(
            content=roll_text,
            sender_id=user.id,
            room_id=room_id,
            message_type=MessageType.SYSTEM,
        )

        session.add(roll_message)
        session.commit()

        return {
            "type": "action_message",
            "content": roll_text,
            "user_id": user.id,
            "room_id": room_id,
            "broadcast": True,
        }

    @staticmethod
    async def _handle_flip(
        args: List[str], user: User, room_id: int, session: Session
    ) -> Dict[str, Any]:
        """Handle /flip command"""
        import random

        result = "Heads" if random.choice([True, False]) else "Tails"
        flip_text = f"🪙 {user.nickname} flipped a coin: **{result}**"

        # Create flip message in database
        flip_message = Message(
            content=flip_text,
            sender_id=user.id,
            room_id=room_id,
            message_type=MessageType.SYSTEM,
        )

        session.add(flip_message)
        session.commit()

        return {
            "type": "action_message",
            "content": flip_text,
            "user_id": user.id,
            "room_id": room_id,
            "broadcast": True,
        }
