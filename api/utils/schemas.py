from pydantic import BaseModel, validator
from typing import Optional, List
from datetime import datetime
from .models import UserStatus, MessageType
import re

# User schemas
class UserCreate(BaseModel):
    nickname: str
    age_group: str
    
    @validator('nickname')
    def validate_nickname(cls, v):
        v = v.strip()
        if len(v) < 3:
            raise ValueError('Nickname must be at least 3 characters long')
        if len(v) > 50:
            raise ValueError('Nickname must be less than 50 characters')
        if not re.match(r'^[a-zA-Z0-9_-]+$', v):
            raise ValueError('Nickname can only contain letters, numbers, hyphens, and underscores')
        return v
    
    @validator('age_group')
    def validate_age_group(cls, v):
        v = v.strip()
        if v not in ['18-20', '21-25', '26+']:
            raise ValueError('Age group must be one of: 18-20, 21-25, 26+')
        return v

class UserResponse(BaseModel):
    id: int
    nickname: str
    age_group: str
    status: UserStatus
    is_active: bool
    created_at: datetime
    last_seen: datetime

class UserUpdate(BaseModel):
    status: Optional[UserStatus] = None

# Room schemas
class RoomCreate(BaseModel):
    name: str
    description: Optional[str] = None
    is_private: bool = False
    
    @validator('name')
    def validate_room_name(cls, v):
        if len(v) < 2:
            raise ValueError('Room name must be at least 2 characters long')
        if len(v) > 50:
            raise ValueError('Room name must be less than 50 characters')
        if not v.replace('-', '').replace('_', '').isalnum():
            raise ValueError('Room name can only contain letters, numbers, hyphens, and underscores')
        return v

class RoomResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    is_private: bool
    creator_id: int
    created_at: datetime

# Message schemas
class MessageCreate(BaseModel):
    content: str
    room_id: int
    reply_to_id: Optional[int] = None
    
    @validator('content')
    def validate_content(cls, v):
        if len(v.strip()) == 0:
            raise ValueError('Message content cannot be empty')
        if len(v) > 2000:
            raise ValueError('Message content must be less than 2000 characters')
        return v.strip()

class MessageResponse(BaseModel):
    id: int
    content: str
    message_type: MessageType
    sender_id: int
    room_id: int
    reply_to_id: Optional[int]
    is_edited: bool
    created_at: datetime
    updated_at: Optional[datetime]
    sender: UserResponse

class MessageUpdate(BaseModel):
    content: str
    
    @validator('content')
    def validate_content(cls, v):
        if len(v.strip()) == 0:
            raise ValueError('Message content cannot be empty')
        if len(v) > 2000:
            raise ValueError('Message content must be less than 2000 characters')
        return v.strip()

# WebSocket schemas
class WSMessage(BaseModel):
    type: str  # "message", "join_room", "leave_room", "typing", "command"
    content: Optional[str] = None
    room_id: Optional[int] = None
    target_user: Optional[str] = None

# Auth schemas
class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class TokenData(BaseModel):
    nickname: Optional[str] = None
