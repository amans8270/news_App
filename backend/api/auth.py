from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from google.oauth2 import id_token
from google.auth.transport import requests

from backend.core.config import settings
from backend.core.database import get_db
from backend.core.security import create_access_token
from backend.models.schemas import User
from backend.api.deps import get_current_user

router = APIRouter()

class GoogleToken(BaseModel):
    token: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str

class UserResponse(BaseModel):
    id: int
    email: str
    role: str
    is_active: bool

    class Config:
        orm_mode = True

@router.post("/google", response_model=TokenResponse)
def google_auth(token_data: GoogleToken, db: Session = Depends(get_db)):
    try:
        # Verify the Google token
        idinfo = id_token.verify_oauth2_token(
            token_data.token, 
            requests.Request(), 
            settings.GOOGLE_CLIENT_ID
        )

        email = idinfo.get('email')
        
        if not email:
            raise HTTPException(status_code=400, detail="Email not provided by Google")

        # Get or create user
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                email=email,
                hashed_password="",  # No password for OAuth users
                role="consumer"
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            
        # Create our short-lived JWT token
        access_token = create_access_token(subject=user.id)
        
        return {"access_token": access_token, "token_type": "bearer"}

    except ValueError:
        # Invalid token
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Google token"
        )

@router.get("/me", response_model=UserResponse)
def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user
