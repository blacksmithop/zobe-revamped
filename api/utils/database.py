from sqlmodel import SQLModel, create_engine, Session, select
from .config import settings
from utils import models

# Create engine
engine = create_engine(settings.DATABASE_URL, echo=True)


def create_db_and_tables():
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        general_room = session.exec(select(models.Room).where(models.Room.name == "general")).first()
        if not general_room:
            system_user = session.exec(select(models.User).where(models.User.nickname == "system")).first()
            if not system_user:
                system_user = models.User(
                    nickname="system",
                    age_group="26+",
                    is_active=True,
                    is_admin=True,  # Set admin role
                    status=models.UserStatus.OFFLINE
                )
                session.add(system_user)
                session.commit()
                session.refresh(system_user)

            general_room = models.Room(
                name="general",
                description="General chat room for everyone",
                creator_id=system_user.id,
                is_private=False,
            )
            session.add(general_room)
            session.commit()


def get_session():
    with Session(engine) as session:
        yield session
