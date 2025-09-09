from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List
from datetime import datetime
from enum import Enum


class UserStatus(str, Enum):
    ONLINE = "online"
    BUSY = "busy"
    IDLE = "idle"
    OFFLINE = "offline"


class MessageType(str, Enum):
    TEXT = "text"
    SYSTEM = "system"
    COMMAND = "command"


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    nickname: str = Field(unique=True, index=True, max_length=50)
    age_group: str = Field(max_length=10)
    status: UserStatus = Field(default=UserStatus.ONLINE)
    is_active: bool = Field(default=True)
    is_admin: bool = Field(default=False)  # New field
    created_at: datetime = Field(default_factory=datetime.utcnow)
    last_seen: datetime = Field(default_factory=datetime.utcnow)

    # Relationships
    sent_messages: List["Message"] = Relationship(back_populates="sender")
    created_rooms: List["Room"] = Relationship(back_populates="creator")
    friendships_initiated: List["Friendship"] = Relationship(
        back_populates="user",
        sa_relationship_kwargs={"foreign_keys": "Friendship.user_id"},
    )
    friendships_received: List["Friendship"] = Relationship(
        back_populates="friend",
        sa_relationship_kwargs={"foreign_keys": "Friendship.friend_id"},
    )
    blocks_initiated: List["UserBlock"] = Relationship(
        back_populates="blocker",
        sa_relationship_kwargs={"foreign_keys": "UserBlock.blocker_id"},
    )
    blocks_received: List["UserBlock"] = Relationship(
        back_populates="blocked",
        sa_relationship_kwargs={"foreign_keys": "UserBlock.blocked_id"},
    )


class Room(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(unique=True, index=True, max_length=50)
    description: Optional[str] = Field(default=None, max_length=200)
    is_private: bool = Field(default=False)
    creator_id: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Relationships
    creator: User = Relationship(back_populates="created_rooms")
    messages: List["Message"] = Relationship(back_populates="room")


class Message(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    content: str = Field(max_length=2000)
    message_type: MessageType = Field(default=MessageType.TEXT)
    sender_id: int = Field(foreign_key="user.id", index=True)  # Add index
    room_id: int = Field(foreign_key="room.id", index=True)   # Add index
    reply_to_id: Optional[int] = Field(default=None, foreign_key="message.id")
    is_edited: bool = Field(default=False)
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)  # Add index
    updated_at: Optional[datetime] = Field(default=None)

    # Relationships
    sender: User = Relationship(back_populates="sent_messages")
    room: Room = Relationship(back_populates="messages")
    reply_to: Optional["Message"] = Relationship(
        back_populates="replies", sa_relationship_kwargs={"remote_side": "Message.id"}
    )
    replies: List["Message"] = Relationship(back_populates="reply_to")


class Friendship(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    friend_id: int = Field(foreign_key="user.id")
    status: str = Field(default="pending")  # pending, accepted, declined
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Relationships
    user: User = Relationship(
        back_populates="friendships_initiated",
        sa_relationship_kwargs={"foreign_keys": "Friendship.user_id"},
    )
    friend: User = Relationship(
        back_populates="friendships_received",
        sa_relationship_kwargs={"foreign_keys": "Friendship.friend_id"},
    )


class UserBlock(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    blocker_id: int = Field(foreign_key="user.id")
    blocked_id: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Relationships
    blocker: User = Relationship(
        back_populates="blocks_initiated",
        sa_relationship_kwargs={"foreign_keys": "UserBlock.blocker_id"},
    )
    blocked: User = Relationship(
        back_populates="blocks_received",
        sa_relationship_kwargs={"foreign_keys": "UserBlock.blocked_id"},
    )


class UserMute(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    muter_id: int = Field(foreign_key="user.id")
    muted_id: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    expires_at: Optional[datetime] = Field(default=None)
    
    # Relationships
    muter: User = Relationship(
        back_populates=None,
        sa_relationship_kwargs={"foreign_keys": "UserMute.muter_id"}
    )
    muted: User = Relationship(
        back_populates=None,
        sa_relationship_kwargs={"foreign_keys": "UserMute.muted_id"}
    )
    
    class Config:
        table_args = (
            {"sqlite_autoincrement": True},
            {"unique_together": ("muter_id", "muted_id")}  # Prevent duplicate mutes
        )   


class CommandLog(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    command: str = Field(max_length=100)
    parameters: Optional[str] = Field(default=None, max_length=500)
    room_id: int = Field(foreign_key="room.id")
    executed_at: datetime = Field(default_factory=datetime.utcnow)
    success: bool = Field(default=True)
    error_message: Optional[str] = Field(default=None, max_length=500)
