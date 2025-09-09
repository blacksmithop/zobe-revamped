from decouple import config
from typing import Optional

class Settings:
    DATABASE_URL: str = config("DATABASE_URL", default="sqlite:///./chat.db")
    SECRET_KEY: str = config("SECRET_KEY", default="your-secret-key-change-in-production")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = config("ACCESS_TOKEN_EXPIRE_MINUTES", default=30, cast=int)
    ALLOWED_ORIGINS: list = config("ALLOWED_ORIGINS", default="http://localhost:3000,http://127.0.0.1:3000", cast=lambda v: [s.strip() for s in v.split(',')])

settings = Settings()
