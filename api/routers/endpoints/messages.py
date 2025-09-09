from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlmodel import Session, select
from datetime import datetime

from utils import auth, database, models, schemas

router = APIRouter()


@router.get("/room/{room_id}", response_model=List[schemas.MessageResponse])
async def get_room_messages(
    room_id: int,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, le=200),
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user),
):
    """Get messages from a specific room"""
    # Verify room exists
    room = session.get(models.Room, room_id)
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Room not found"
        )

    # Get messages with sender information
    statement = (
        select(models.Message)
        .where(models.Message.room_id == room_id)
        .order_by(models.Message.created_at.desc())
        .offset(skip)
        .limit(limit)
    )

    messages = session.exec(statement).all()

    # Reverse to get chronological order
    messages.reverse()

    result = []
    for message in messages:
        sender = session.get(models.User, message.sender_id)
        result.append(
            schemas.MessageResponse(
                id=message.id,
                content=message.content,
                message_type=message.message_type,
                sender_id=message.sender_id,
                room_id=message.room_id,
                reply_to_id=message.reply_to_id,
                is_edited=message.is_edited,
                created_at=message.created_at,
                updated_at=message.updated_at,
                sender=schemas.UserResponse(
                    id=sender.id,
                    nickname=sender.nickname,
                    age_group=sender.age_group,
                    status=sender.status,
                    is_active=sender.is_active,
                    created_at=sender.created_at,
                    last_seen=sender.last_seen,
                ),
            )
        )

    return result


@router.post("/", response_model=schemas.MessageResponse)
async def create_message(
    message_data: schemas.MessageCreate,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user),
):
    try:
        with session.begin():
            room = session.get(models.Room, message_data.room_id)
            if not room:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND, detail="Room not found"
                )

        # Verify reply_to message exists if specified
        if message_data.reply_to_id:
            reply_message = session.get(models.Message, message_data.reply_to_id)
            if not reply_message or reply_message.room_id != message_data.room_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid reply message",
                )

        message = models.Message(
            content=message_data.content,
            sender_id=current_user.id,
            room_id=message_data.room_id,
            reply_to_id=message_data.reply_to_id,
            message_type=models.MessageType.TEXT,
        )

        session.add(message)
        session.commit()
        session.refresh(message)

        return schemas.MessageResponse(
            id=message.id,
            content=message.content,
            message_type=message.message_type,
            sender_id=message.sender_id,
            room_id=message.room_id,
            reply_to_id=message.reply_to_id,
            is_edited=message.is_edited,
            created_at=message.created_at,
            updated_at=message.updated_at,
            sender=schemas.UserResponse(
                id=current_user.id,
                nickname=current_user.nickname,
                age_group=current_user.age_group,
                status=current_user.status,
                is_active=current_user.is_active,
                created_at=current_user.created_at,
                last_seen=current_user.last_seen,
            ),
        )
    except Exception as e:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create message: {str(e)}",
        )


@router.put("/{message_id}", response_model=schemas.MessageResponse)
async def update_message(
    message_id: int,
    message_update: schemas.MessageUpdate,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user),
):
    """Update a message (only sender can update)"""
    message = session.get(models.Message, message_id)
    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Message not found"
        )

    if message.sender_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Can only edit your own messages",
        )

    message.content = message_update.content
    message.is_edited = True
    message.updated_at = datetime.utcnow()

    session.add(message)
    session.commit()
    session.refresh(message)

    return schemas.MessageResponse(
        id=message.id,
        content=message.content,
        message_type=message.message_type,
        sender_id=message.sender_id,
        room_id=message.room_id,
        reply_to_id=message.reply_to_id,
        is_edited=message.is_edited,
        created_at=message.created_at,
        updated_at=message.updated_at,
        sender=schemas.UserResponse(
            id=current_user.id,
            nickname=current_user.nickname,
            age_group=current_user.age_group,
            status=current_user.status,
            is_active=current_user.is_active,
            created_at=current_user.created_at,
            last_seen=current_user.last_seen,
        ),
    )


@router.delete("/{message_id}")
async def delete_message(
    message_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user),
):
    """Delete a message (only sender can delete)"""
    message = session.get(models.Message, message_id)
    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Message not found"
        )

    if message.sender_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Can only delete your own messages",
        )

    session.delete(message)
    session.commit()

    return {"message": "Message deleted successfully"}


@router.get("/search")
async def search_messages(
    query: str = Query(..., min_length=1),
    room_id: Optional[int] = Query(None),
    limit: int = Query(50, le=200),
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user),
):
    """Search messages by content"""
    statement = select(models.Message).where(models.Message.content.contains(query))

    if room_id:
        room = session.get(models.Room, room_id)
        if not room:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Room not found"
            )
        statement = statement.where(models.Message.room_id == room_id)

    statement = statement.order_by(models.Message.created_at.desc()).limit(limit)
    messages = session.exec(statement).all()

    result = []
    for message in messages:
        sender = session.get(models.User, message.sender_id)
        result.append(
            schemas.MessageResponse(
                id=message.id,
                content=message.content,
                message_type=message.message_type,
                sender_id=message.sender_id,
                room_id=message.room_id,
                reply_to_id=message.reply_to_id,
                is_edited=message.is_edited,
                created_at=message.created_at,
                updated_at=message.updated_at,
                sender=schemas.UserResponse(
                    id=sender.id,
                    nickname=sender.nickname,
                    age_group=sender.age_group,
                    status=sender.status,
                    is_active=sender.is_active,
                    created_at=sender.created_at,
                    last_seen=sender.last_seen,
                ),
            )
        )

    return result
