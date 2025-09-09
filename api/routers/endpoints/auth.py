from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from utils import auth, config, database, models, schemas

router = APIRouter()


@router.post("/register", response_model=schemas.Token)
async def register_user(
    user_data: schemas.UserCreate, session: Session = Depends(database.get_session)
):
    """Register a new user with unique nickname"""
    try:
        # Check if nickname is available
        if not auth.validate_nickname_availability(user_data.nickname, session):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="Nickname already taken"
            )

        # Create new user
        new_user = models.User(
            nickname=user_data.nickname, age_group=user_data.age_group
        )

        session.add(new_user)
        session.commit()
        session.refresh(new_user)

        # Create access token
        access_token = auth.create_user_token(new_user)

        return schemas.Token(
            access_token=access_token,
            token_type="bearer",
            user=schemas.UserResponse(
                id=new_user.id,
                nickname=new_user.nickname,
                age_group=new_user.age_group,
                status=new_user.status,
                is_active=new_user.is_active,
                created_at=new_user.created_at,
                last_seen=new_user.last_seen,
            ),
        )
    except Exception as e:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to register user: {str(e)}",
        )


@router.post("/login", response_model=schemas.Token)
async def login_user(
    user_data: schemas.UserCreate, session: Session = Depends(database.get_session)
):
    """Login existing user or create if doesn't exist"""

    # Check if user exists
    statement = select(models.User).where(models.User.nickname == user_data.nickname)
    existing_user = session.exec(statement).first()

    if existing_user:
        # Update user status and last seen
        existing_user.status = "online"
        existing_user.is_active = True
        existing_user.age_group = user_data.age_group  # Allow age group updates
        session.add(existing_user)
        session.commit()
        session.refresh(existing_user)

        access_token = auth.create_user_token(existing_user)

        return schemas.Token(
            access_token=access_token,
            token_type="bearer",
            user=schemas.UserResponse(
                id=existing_user.id,
                nickname=existing_user.nickname,
                age_group=existing_user.age_group,
                status=existing_user.status,
                is_active=existing_user.is_active,
                created_at=existing_user.created_at,
                last_seen=existing_user.last_seen,
            ),
        )
    else:
        # Create new user if doesn't exist
        return await register_user(user_data, session)


@router.get("/validate-nickname")
async def validate_nickname(
    nickname: str, session: Session = Depends(database.get_session)
):
    """Validate if nickname is available"""
    is_available = auth.validate_nickname_availability(nickname, session)

    return {
        "nickname": nickname,
        "available": is_available,
        "message": (
            "Nickname is available" if is_available else "Nickname already taken"
        ),
    }


@router.get("/me", response_model=schemas.UserResponse)
async def get_current_user_info(
    current_user: models.User = Depends(auth.get_current_user),
):
    """Get current authenticated user information"""
    return schemas.UserResponse(
        id=current_user.id,
        nickname=current_user.nickname,
        age_group=current_user.age_group,
        status=current_user.status,
        is_active=current_user.is_active,
        created_at=current_user.created_at,
        last_seen=current_user.last_seen,
    )


@router.post("/logout")
async def logout_user(
    current_user: models.User = Depends(auth.get_current_user),
    session: Session = Depends(database.get_session),
):
    """Logout user by setting status to offline"""
    current_user.status = "offline"
    session.add(current_user)
    session.commit()

    return {"message": "Successfully logged out"}
