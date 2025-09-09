from fastapi import APIRouter
from .endpoints import (
    admin,
    auth,
    commands,
    messages,
    rooms,
    users
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(rooms.router, prefix="/rooms", tags=["Rooms"])
api_router.include_router(messages.router, prefix="/messages", tags=["Messages"])
api_router.include_router(admin.router, prefix="/admin", tags=["Admin"])
api_router.include_router(commands.router, prefix="/commands", tags=["Commands"])
