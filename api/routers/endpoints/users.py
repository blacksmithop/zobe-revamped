from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlmodel import Session, select
from datetime import datetime

from utils import auth, database, models, schemas
from utils.services.user_service import UserService

router = APIRouter()

@router.get("/", response_model=List[schemas.UserResponse])
async def get_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, le=1000),
    status_filter: str = Query(None, description="Filter by user status"),
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get list of users with optional filtering"""
    statement = select(models.User).where(models.User.is_active == True)
    
    if status_filter:
        statement = statement.where(models.User.status == status_filter)
    
    statement = statement.offset(skip).limit(limit)
    users = session.exec(statement).all()
    
    return [schemas.UserResponse(
        id=user.id,
        nickname=user.nickname,
        age_group=user.age_group,
        status=user.status,
        is_active=user.is_active,
        created_at=user.created_at,
        last_seen=user.last_seen
    ) for user in users]

@router.get("/{user_id}", response_model=schemas.UserResponse)
async def get_user(
    user_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get specific user by ID"""
    user = session.get(models.User, user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    return schemas.UserResponse(
        id=user.id,
        nickname=user.nickname,
        age_group=user.age_group,
        status=user.status,
        is_active=user.is_active,
        created_at=user.created_at,
        last_seen=user.last_seen
    )

@router.get("/nickname/{nickname}", response_model=schemas.UserResponse)
async def get_user_by_nickname(
    nickname: str,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get specific user by nickname"""
    statement = select(models.User).where(models.User.nickname == nickname, models.User.is_active == True)
    user = session.exec(statement).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    return schemas.UserResponse(
        id=user.id,
        nickname=user.nickname,
        age_group=user.age_group,
        status=user.status,
        is_active=user.is_active,
        created_at=user.created_at,
        last_seen=user.last_seen
    )

@router.put("/me", response_model=schemas.UserResponse)
async def update_current_user(
    user_update: schemas.UserUpdate,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Update current user's information"""
    if user_update.status:
        current_user.status = user_update.status
    
    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    
    return schemas.UserResponse(
        id=current_user.id,
        nickname=current_user.nickname,
        age_group=current_user.age_group,
        status=current_user.status,
        is_active=current_user.is_active,
        created_at=current_user.created_at,
        last_seen=current_user.last_seen
    )

@router.get("/me/friends", response_model=List[schemas.UserResponse])
async def get_my_friends(
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get current user's friends"""
    # Get accepted friendships where current user is either user or friend
    statement = select(models.Friendship).where(
        ((models.Friendship.user_id == current_user.id) | (models.Friendship.friend_id == current_user.id)),
        models.Friendship.status == "accepted"
    )
    friendships = session.exec(statement).all()
    
    friend_ids = []
    for friendship in friendships:
        if friendship.user_id == current_user.id:
            friend_ids.append(friendship.friend_id)
        else:
            friend_ids.append(friendship.user_id)
    
    if not friend_ids:
        return []
    
    friends = session.exec(select(models.User).where(models.User.id.in_(friend_ids))).all()
    
    return [schemas.UserResponse(
        id=friend.id,
        nickname=friend.nickname,
        age_group=friend.age_group,
        status=friend.status,
        is_active=friend.is_active,
        created_at=friend.created_at,
        last_seen=friend.last_seen
    ) for friend in friends]

@router.post("/friend/{user_id}")
async def send_friend_request(
    user_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Send friend request to user"""
    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot send friend request to yourself"
        )
    
    target_user = session.get(models.User, user_id)
    if not target_user or not target_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Check if friendship already exists
    existing = session.exec(select(models.Friendship).where(
        ((models.Friendship.user_id == current_user.id) & (models.Friendship.friend_id == user_id)) |
        ((models.Friendship.user_id == user_id) & (models.Friendship.friend_id == current_user.id))
    )).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Friend request already exists or users are already friends"
        )
    
    friendship = models.Friendship(
        user_id=current_user.id,
        friend_id=user_id,
        status="pending"
    )
    
    session.add(friendship)
    session.commit()
    
    return {"message": f"Friend request sent to {target_user.nickname}"}

@router.post("/friend/{user_id}/accept")
async def accept_friend_request(
    user_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Accept friend request"""
    friendship = session.exec(select(models.Friendship).where(
        models.Friendship.user_id == user_id,
        models.Friendship.friend_id == current_user.id,
        models.Friendship.status == "pending"
    )).first()
    
    if not friendship:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Friend request not found"
        )
    
    friendship.status = "accepted"
    session.add(friendship)
    session.commit()
    
    return {"message": "Friend request accepted"}

@router.post("/block/{user_id}")
async def block_user(
    user_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Block a user"""
    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot block yourself"
        )
    
    target_user = session.get(models.User, user_id)
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Check if already blocked
    existing_block = session.exec(select(models.UserBlock).where(
        models.UserBlock.blocker_id == current_user.id,
        models.UserBlock.blocked_id == user_id
    )).first()
    
    if existing_block:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is already blocked"
        )
    
    block = models.UserBlock(
        blocker_id=current_user.id,
        blocked_id=user_id
    )
    
    session.add(block)
    session.commit()
    
    return {"message": f"User {target_user.nickname} has been blocked"}

@router.delete("/block/{user_id}")
async def unblock_user(
    user_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Unblock a user"""
    block = session.exec(select(models.UserBlock).where(
        models.UserBlock.blocker_id == current_user.id,
        models.UserBlock.blocked_id == user_id
    )).first()
    
    if not block:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User is not blocked"
        )
    
    session.delete(block)
    session.commit()
    
    return {"message": "User has been unblocked"}

@router.get("/online", response_model=List[schemas.UserResponse])
async def get_online_users(
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get all currently online users"""
    return UserService.get_online_users(session)

@router.get("/search", response_model=List[schemas.UserResponse])
async def search_users(
    q: str = Query(..., min_length=1, description="Search query"),
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Search users by nickname"""
    return UserService.search_users(q, current_user.id, session)

@router.get("/{user_id}/stats")
async def get_user_stats(
    user_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get user statistics"""
    stats = UserService.get_user_stats(user_id, session)
    if not stats:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    return stats

@router.get("/{user_id}/relationship")
async def get_user_relationship(
    user_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get relationship status with another user"""
    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot get relationship with yourself"
        )
    
    # Verify target user exists
    target_user = session.get(models.User, user_id)
    if not target_user or not target_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    return UserService.get_user_relationships(current_user.id, user_id, session)

@router.post("/mute/{user_id}")
async def mute_user(
    user_id: int,
    duration_hours: Optional[int] = Query(None, description="Mute duration in hours (permanent if not specified)"),
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Mute a user"""
    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot mute yourself"
        )
    
    target_user = session.get(models.User, user_id)
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    success = UserService.mute_user(current_user.id, user_id, duration_hours, session)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to mute user"
        )
    
    duration_text = f"for {duration_hours} hours" if duration_hours else "permanently"
    return {"message": f"User {target_user.nickname} has been muted {duration_text}"}

@router.delete("/mute/{user_id}")
async def unmute_user(
    user_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Unmute a user"""
    success = UserService.unmute_user(current_user.id, user_id, session)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User is not muted"
        )
    
    target_user = session.get(models.User, user_id)
    return {"message": f"User {target_user.nickname if target_user else 'Unknown'} has been unmuted"}

@router.get("/me/blocked", response_model=List[schemas.UserResponse])
async def get_blocked_users(
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get list of users blocked by current user"""
    blocks = session.exec(select(models.UserBlock).where(
        models.UserBlock.blocker_id == current_user.id
    )).all()
    
    if not blocks:
        return []
    
    blocked_user_ids = [block.blocked_id for block in blocks]
    blocked_users = session.exec(select(models.User).where(models.User.id.in_(blocked_user_ids))).all()
    
    return [schemas.UserResponse(
        id=user.id,
        nickname=user.nickname,
        age_group=user.age_group,
        status=user.status,
        is_active=user.is_active,
        created_at=user.created_at,
        last_seen=user.last_seen
    ) for user in blocked_users]

@router.get("/me/muted", response_model=List[dict])
async def get_muted_users(
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get list of users muted by current user"""
    mutes = session.exec(select(models.UserMute).where(
        models.UserMute.muter_id == current_user.id
    )).all()
    
    result = []
    for mute in mutes:
        user = session.get(models.User, mute.muted_id)
        if user:
            result.append({
                "user": schemas.UserResponse(
                    id=user.id,
                    nickname=user.nickname,
                    age_group=user.age_group,
                    status=user.status,
                    is_active=user.is_active,
                    created_at=user.created_at,
                    last_seen=user.last_seen
                ),
                "muted_at": mute.created_at,
                "expires_at": mute.expires_at,
                "is_permanent": mute.expires_at is None
            })
    
    return result