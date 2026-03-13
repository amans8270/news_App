import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI News Platform"
    API_V1_STR: str = "/api/v1"
    
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "fallback_secret_for_dev_only")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15 # 15 minutes for security
    
    # Google OAuth2
    GOOGLE_CLIENT_ID: str = os.getenv("GOOGLE_CLIENT_ID", "")
    GOOGLE_CLIENT_SECRET: str = os.getenv("GOOGLE_CLIENT_SECRET", "")
    
    # Database - use DATABASE_URL env var for Docker, or construct from individual vars
    DATABASE_URL: str = os.getenv("DATABASE_URL", "postgresql+pg8000://newsadmin:newspassword@localhost:5432/news_db")
    
    # Redis & Celery - use REDIS_URL env var for Docker, or construct from individual vars
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
        
    # External APIs
    MEDIASTACK_API_KEY: str = os.getenv("MEDIASTACK_API_KEY", "")
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")

    class Config:
        case_sensitive = True
        env_file = ".env"

settings = Settings()
