from typing import List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlmodel import Session, select

from utils import auth, database, models, schemas

router = APIRouter()

@router.get("/", response_model=List[schemas.RoomResponse])
async def get_rooms(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, le=1000),
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get list of all rooms"""
    statement = select(models.Room).offset(skip).limit(limit)
    rooms = session.exec(statement).all()
    
    return [schemas.RoomResponse(
        id=room.id,
        name=room.name,
        description=room.description,
        is_private=room.is_private,
        creator_id=room.creator_id,
        created_at=room.created_at
    ) for room in rooms]

@router.get("/{room_id}", response_model=schemas.RoomResponse)
async def get_room(
    room_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get specific room by ID"""
    room = session.get(models.Room, room_id)
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found"
        )
    
    return schemas.RoomResponse(
        id=room.id,
        name=room.name,
        description=room.description,
        is_private=room.is_private,
        creator_id=room.creator_id,
        created_at=room.created_at
    )

@router.get("/name/{room_name}", response_model=schemas.RoomResponse)
async def get_room_by_name(
    room_name: str,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Get specific room by name"""
    statement = select(models.Room).where(models.Room.name == room_name)
    room = session.exec(statement).first()
    
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found"
        )
    
    return schemas.RoomResponse(
        id=room.id,
        name=room.name,
        description=room.description,
        is_private=room.is_private,
        creator_id=room.creator_id,
        created_at=room.created_at
    )

@router.post("/", response_model=schemas.RoomResponse)
async def create_room(
    room_data: schemas.RoomCreate,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Create a new room"""
    # Check if room name already exists
    existing_room = session.exec(select(models.Room).where(models.Room.name == room_data.name)).first()
    if existing_room:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Room name already exists"
        )
    
    room = models.Room(
        name=room_data.name,
        description=room_data.description,
        is_private=room_data.is_private,
        creator_id=current_user.id
    )
    
    session.add(room)
    session.commit()
    session.refresh(room)
    
    return schemas.RoomResponse(
        id=room.id,
        name=room.name,
        description=room.description,
        is_private=room.is_private,
        creator_id=room.creator_id,
        created_at=room.created_at
    )

@router.delete("/{room_id}")
async def delete_room(
    room_id: int,
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Delete a room (only creator can delete)"""
    room = session.get(models.Room, room_id)
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found"
        )
    
    if room.creator_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only room creator can delete the room"
        )
    
    if room.name == "general":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete the general room"
        )
    
    session.delete(room)
    session.commit()
    
    return {"message": f"Room {room.name} has been deleted"}