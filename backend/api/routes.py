from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from datetime import datetime

from backend.core.database import get_db
from backend.models.schemas import Article, SavedArticle, User
from pydantic import BaseModel

router = APIRouter()

# --- Pydantic Response Models ---
class ArticleResponse(BaseModel):
    id: int
    title: str
    original_url: Optional[str]
    source_name: str
    image_url: Optional[str]
    category: str
    summary_60_words: str
    published_at: datetime
    is_citizen_post: bool

    class Config:
        orm_mode = True

# --- API Endpoints ---
@router.get("/feed", response_model=List[ArticleResponse])
def get_news_feed(skip: int = 0, limit: int = 20, category: Optional[str] = None, db: Session = Depends(get_db)):
    """
    Get paginated news feed for the mobile app.
    Only returns articles not deleted by the 7-day retention cron.
    """
    query = db.query(Article)
    if category:
        query = query.filter(Article.category == category)
        
    articles = query.order_by(desc(Article.published_at)).offset(skip).limit(limit).all()
    return articles

@router.post("/articles/{article_id}/save")
def save_article(article_id: int, user_id: int = 1, db: Session = Depends(get_db)):
    """
    Mock saving an article for a user.
    This protects the article from the 7-day deletion cron job.
    """
    # 1. Verify user exists (Mocking auth with user_id=1 for now)
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        # Create a mock user if one doesn't exist
        user = User(email="test@user.com", hashed_password="hashed")
        db.add(user)
        db.commit()
    
    # 2. Verify article exists
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
        
    # 3. Check if already saved
    existing_save = db.query(SavedArticle).filter(
        SavedArticle.user_id == user.id, 
        SavedArticle.article_id == article.id
    ).first()
    
    if existing_save:
        return {"message": "Article already saved"}
        
    # 4. Save article
    new_save = SavedArticle(user_id=user.id, article_id=article.id)
    db.add(new_save)
    db.commit()
    
    return {"message": "Article saved successfully. It is now protected from 7-day deletion."}

@router.get("/saved-news", response_model=List[ArticleResponse])
def get_saved_news(user_id: int = 1, db: Session = Depends(get_db)):
    """
    Get all articles specific to a user.
    """
    saves = db.query(SavedArticle).filter(SavedArticle.user_id == user_id).all()
    articles = [save.article for save in saves]
    return articles
