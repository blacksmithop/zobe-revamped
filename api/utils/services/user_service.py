from typing import List, Optional, Dict, Any
from sqlmodel import Session, select
from datetime import datetime, timedelta

from ..models import User, Friendship, UserBlock, UserMute, Room, Message
from ..schemas import UserResponse

class UserService:
    """Service class for user management operations"""
    
    @staticmethod
    def get_user_stats(user_id: int, session: Session) -> Dict[str, Any]:
        """Get comprehensive user statistics"""
        user = session.get(User, user_id)
        if not user:
            return {}
        
        # Count messages sent
        message_count = len(session.exec(
            select(Message).where(Message.sender_id == user_id)
        ).all())
        
        # Count friends
        friend_count = len(session.exec(
            select(Friendship).where(
                ((Friendship.user_id == user_id) | (Friendship.friend_id == user_id)),
                Friendship.status == "accepted"
            )
        ).all())
        
        # Count rooms created
        rooms_created = len(session.exec(
            select(Room).where(Room.creator_id == user_id)
        ).all())
        
        # Calculate days since joined
        days_since_joined = (datetime.utcnow() - user.created_at).days
        
        return {
            "user_id": user_id,
            "nickname": user.nickname,
            "age_group": user.age_group,
            "status": user.status,
            "message_count": message_count,
            "friend_count": friend_count,
            "rooms_created": rooms_created,
            "days_since_joined": days_since_joined,
            "last_seen": user.last_seen,
            "is_online": user.status in ["online", "busy", "idle"]
        }
    
    @staticmethod
    def get_user_relationships(user_id: int, target_user_id: int, session: Session) -> Dict[str, bool]:
        """Get relationship status between two users"""
        # Check if they are friends
        friendship = session.exec(select(Friendship).where(
            ((Friendship.user_id == user_id) & (Friendship.friend_id == target_user_id)) |
            ((Friendship.user_id == target_user_id) & (Friendship.friend_id == user_id)),
            Friendship.status == "accepted"
        )).first()
        
        # Check if user has blocked target
        is_blocked = bool(session.exec(select(UserBlock).where(
            UserBlock.blocker_id == user_id,
            UserBlock.blocked_id == target_user_id
        )).first())
        
        # Check if user has muted target
        mute = session.exec(select(UserMute).where(
            UserMute.muter_id == user_id,
            UserMute.muted_id == target_user_id
        )).first()
        
        is_muted = False
        if mute:
            if mute.expires_at is None or mute.expires_at > datetime.utcnow():
                is_muted = True
        
        # Check if there's a pending friend request
        pending_request = session.exec(select(Friendship).where(
            ((Friendship.user_id == user_id) & (Friendship.friend_id == target_user_id)) |
            ((Friendship.user_id == target_user_id) & (Friendship.friend_id == user_id)),
            Friendship.status == "pending"
        )).first()
        
        return {
            "are_friends": bool(friendship),
            "is_blocked": is_blocked,
            "is_muted": is_muted,
            "has_pending_request": bool(pending_request),
            "request_sent_by_me": bool(pending_request and pending_request.user_id == user_id) if pending_request else False
        }
    
    @staticmethod
    def get_online_users(session: Session) -> List[UserResponse]:
        """Get all currently online users"""
        # Consider users online if they were active in the last 5 minutes
        cutoff_time = datetime.utcnow() - timedelta(minutes=5)
        
        statement = select(User).where(
            User.is_active == True,
            User.status.in_(["online", "busy", "idle"]),
            User.last_seen >= cutoff_time
        )
        
        users = session.exec(statement).all()
        
        return [UserResponse(
            id=user.id,
            nickname=user.nickname,
            age_group=user.age_group,
            status=user.status,
            is_active=user.is_active,
            created_at=user.created_at,
            last_seen=user.last_seen
        ) for user in users]
    
    @staticmethod
    def search_users(query: str, current_user_id: int, session: Session) -> List[UserResponse]:
        """Search users by nickname"""
        statement = select(User).where(
            User.nickname.contains(query),
            User.is_active == True,
            User.id != current_user_id  # Exclude current user
        ).limit(20)
        
        users = session.exec(statement).all()
        
        return [UserResponse(
            id=user.id,
            nickname=user.nickname,
            age_group=user.age_group,
            status=user.status,
            is_active=user.is_active,
            created_at=user.created_at,
            last_seen=user.last_seen
        ) for user in users]
    
    @staticmethod
    def mute_user(muter_id: int, muted_id: int, duration_hours: Optional[int], session: Session) -> bool:
        """Mute a user for specified duration"""
        if muter_id == muted_id:
            return False
        
        # Remove existing mute if any
        existing_mute = session.exec(select(UserMute).where(
            UserMute.muter_id == muter_id,
            UserMute.muted_id == muted_id
        )).first()
        
        if existing_mute:
            session.delete(existing_mute)
        
        # Create new mute
        expires_at = None
        if duration_hours:
            expires_at = datetime.utcnow() + timedelta(hours=duration_hours)
        
        mute = UserMute(
            muter_id=muter_id,
            muted_id=muted_id,
            expires_at=expires_at
        )
        
        session.add(mute)
        session.commit()
        
        return True
    
    @staticmethod
    def unmute_user(muter_id: int, muted_id: int, session: Session) -> bool:
        """Unmute a user"""
        mute = session.exec(select(UserMute).where(
            UserMute.muter_id == muter_id,
            UserMute.muted_id == muted_id
        )).first()
        
        if not mute:
            return False
        
        session.delete(mute)
        session.commit()
        
        return True
    
    @staticmethod
    def cleanup_expired_mutes(session: Session) -> int:
        """Clean up expired mutes and return count of cleaned up mutes"""
        expired_mutes = session.exec(select(UserMute).where(
            UserMute.expires_at <= datetime.utcnow()
        )).all()
        
        count = len(expired_mutes)
        
        for mute in expired_mutes:
            session.delete(mute)
        
        session.commit()
        
        return count
