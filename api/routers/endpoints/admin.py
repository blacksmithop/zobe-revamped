from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlmodel import Session, select
from datetime import datetime, timedelta

from utils import auth, database, models, schemas
from utils.services.user_service import UserService

router = APIRouter()

# Simple admin check - in production, you'd want proper role-based access
def is_admin(current_user: models.User = Depends(auth.get_current_user)) -> models.User:
    """Check if user is admin"""
    if not current_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not authenticated"
        )
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    return current_user

@router.get("/stats")
async def get_system_stats(
    session: Session = Depends(database.get_session),
    admin_user: models.User = Depends(is_admin)
) -> Dict[str, Any]:
    """Get system-wide statistics"""
    
    # Count total users
    total_users = len(session.exec(select(models.User)).all())
    active_users = len(session.exec(select(models.User).where(models.User.is_active == True)).all())
    
    # Count online users (active in last 5 minutes)
    cutoff_time = datetime.utcnow() - timedelta(minutes=5)
    online_users = len(session.exec(select(models.User).where(
        models.User.is_active == True,
        models.User.status.in_(["online", "busy", "idle"]),
        models.User.last_seen >= cutoff_time
    )).all())
    
    # Count rooms and messages
    total_rooms = len(session.exec(select(models.Room)).all())
    total_messages = len(session.exec(select(models.Message)).all())
    
    # Messages in last 24 hours
    yesterday = datetime.utcnow() - timedelta(days=1)
    recent_messages = len(session.exec(select(models.Message).where(
        models.Message.created_at >= yesterday
    )).all())
    
    # Command usage
    total_commands = len(session.exec(select(models.CommandLog)).all())
    
    return {
        "users": {
            "total": total_users,
            "active": active_users,
            "online": online_users
        },
        "rooms": {
            "total": total_rooms
        },
        "messages": {
            "total": total_messages,
            "last_24h": recent_messages
        },
        "commands": {
            "total": total_commands
        },
        "timestamp": datetime.utcnow().isoformat()
    }

@router.get("/users", response_model=List[schemas.UserResponse])
async def get_all_users_admin(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, le=1000),
    include_inactive: bool = Query(False),
    session: Session = Depends(database.get_session),
    admin_user: models.User = Depends(is_admin)
):
    """Get all users (admin only)"""
    statement = select(models.User)
    
    if not include_inactive:
        statement = statement.where(models.User.is_active == True)
    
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

@router.post("/users/{user_id}/deactivate")
async def deactivate_user(
    user_id: int,
    session: Session = Depends(database.get_session),
    admin_user: models.User = Depends(is_admin)
):
    """Deactivate a user account"""
    user = session.get(models.User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    if user.id == admin_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot deactivate your own account"
        )
    
    user.is_active = False
    user.status = "offline"
    session.add(user)
    session.commit()
    
    return {"message": f"User {user.nickname} has been deactivated"}

@router.post("/users/{user_id}/activate")
async def activate_user(
    user_id: int,
    session: Session = Depends(database.get_session),
    admin_user: models.User = Depends(is_admin)
):
    """Activate a user account"""
    user = session.get(models.User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    user.is_active = True
    session.add(user)
    session.commit()
    
    return {"message": f"User {user.nickname} has been activated"}

@router.get("/cleanup")
async def cleanup_system(
    session: Session = Depends(database.get_session),
    admin_user: models.User = Depends(is_admin)
):
    """Clean up expired data"""
    
    # Clean up expired mutes
    expired_mutes = UserService.cleanup_expired_mutes(session)
    
    # Mark users as offline if they haven't been seen in 30 minutes
    offline_cutoff = datetime.utcnow() - timedelta(minutes=30)
    offline__users = session.exec(select(models.User).where(
        models.User.last_seen < offline_cutoff,
        models.User.status != "offline"
    )).all()
    
    offline_count = 0
    for user in offline_users:
        user.status = "offline"
        session.add(user)
        offline_count += 1
    
    session.commit()
    
    return {
        "expired_mutes_cleaned": expired_mutes,
        "users_marked_offline": offline_count,
        "timestamp": datetime.utcnow().isoformat()
    }