from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc, or_, and_
from typing import List, Optional
from datetime import datetime, timedelta

from backend.core.database import get_db
from backend.models.schemas import Article, SavedArticle, User
from backend.api.deps import get_current_user
from pydantic import BaseModel, Field
from fastapi_limiter.depends import RateLimiter

router = APIRouter()

# --- Pydantic Response Models ---
class ArticleResponse(BaseModel):
    id: int
    headline: str
    original_url: Optional[str]
    source_name: str
    thumbnail_url: Optional[str]
    category: str
    summary: str
    published_at: datetime
    is_citizen_post: bool

    class Config:
        orm_mode = True

# --- Pydantic Request Models ---
class ArticleCreateRequest(BaseModel):
    """Request model for creating a new article (citizen journalism)"""
    headline: str = Field(..., min_length=5, max_length=200, description="Article headline")
    summary: str = Field(..., min_length=20, max_length=2000, description="Article details/content")
    original_url: Optional[str] = Field(None, max_length=500, description="Source URL if available")
    category: Optional[str] = Field("General", max_length=50, description="Article category")
    thumbnail_url: Optional[str] = Field(None, max_length=500, description="Thumbnail image URL")
    is_citizen_post: bool = Field(True, description="Whether this is from citizen journalism")
    status: Optional[str] = Field("pending", description="Article status (pending, published, rejected)")

    class Config:
        orm_mode = True
        json_schema_extra = {
            "example": {
                "headline": "Major Event in City Center",
                "summary": "A detailed account of what happened...",
                "original_url": "https://twitter.com/user/status/123",
                "category": "Breaking",
                "is_citizen_post": True,
                "status": "pending"
            }
        }

class SearchRequest(BaseModel):
    """Advanced search request model"""
    query: Optional[str] = Field(None, max_length=500, description="Search text in headlines and summaries")
    category: Optional[str] = Field(None, description="Filter by article category")
    source: Optional[str] = Field(None, description="Filter by source name")
    days_back: Optional[int] = Field(7, ge=1, le=30, description="Search articles from last N days")
    citizen_only: Optional[bool] = Field(False, description="Only show citizen journalism posts")
    skip: int = Field(0, ge=0, description="Pagination skip")
    limit: int = Field(20, ge=1, le=100, description="Pagination limit")

    class Config:
        json_schema_extra = {
            "example": {
                "query": "artificial intelligence breakthrough",
                "category": "Technology",
                "days_back": 7,
                "skip": 0,
                "limit": 20
            }
        }

# --- API Endpoints ---
@router.get("/feed", response_model=List[ArticleResponse], dependencies=[Depends(RateLimiter(times=100, minutes=1))])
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
def save_article(article_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Save an article for a user.
    This protects the article from the 7-day deletion cron job.
    """
    # 1. Verify article exists
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
        
    # 3. Check if already saved
    existing_save = db.query(SavedArticle).filter(
        SavedArticle.user_id == current_user.id, 
        SavedArticle.article_id == article.id
    ).first()
    
    if existing_save:
        return {"message": "Article already saved"}
        
    # 4. Save article
    new_save = SavedArticle(user_id=current_user.id, article_id=article.id)
    db.add(new_save)
    db.commit()
    
    return {"message": "Article saved successfully. It is now protected from 7-day deletion."}

@router.get("/saved-news", response_model=List[ArticleResponse])
def get_saved_news(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Get all articles specific to a user.
    """
    saves = db.query(SavedArticle).filter(SavedArticle.user_id == current_user.id).all()
    articles = [save.article for save in saves]
    return articles

@router.post("/articles", response_model=ArticleResponse, status_code=status.HTTP_201_CREATED, dependencies=[Depends(RateLimiter(times=10, minutes=60))])
def create_article(
    article_data: ArticleCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Create a new article (citizen journalism submission).
    
    Rate limited to 10 submissions per hour to prevent spam.
    
    Args:
        article_data: Article details from form submission
        current_user: Authenticated user making the submission
        db: Database session
    
    Returns:
        ArticleResponse: The created article with ID and timestamps
    
    Raises:
        HTTPException: If validation fails or rate limit exceeded
    """
    try:
        # Prevent duplicate submissions within 5 minutes for the same user
        from datetime import timedelta
        recent_article = db.query(Article).filter(
            Article.headline == article_data.headline,
            Article.is_citizen_post == True,
            Article.created_at >= datetime.utcnow() - timedelta(minutes=5)
        ).first()
        
        if recent_article:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Similar article submitted recently. Please wait before submitting again."
            )
        
        # Create new article record
        new_article = Article(
            headline=article_data.headline,
            summary=article_data.summary,
            original_url=article_data.original_url,
            source_name="Community",  # Mark as community submission
            thumbnail_url=article_data.thumbnail_url,
            category=article_data.category or "General",
            status=article_data.status or "pending",
            is_citizen_post=True,
            published_at=datetime.utcnow()
        )
        
        db.add(new_article)
        db.commit()
        db.refresh(new_article)
        
        # Auto-save the article for the submitting user
        save_record = SavedArticle(
            user_id=current_user.id,
            article_id=new_article.id
        )
        db.add(save_record)
        db.commit()
        
        return new_article
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create article: {str(e)}"
        )

@router.post("/search", response_model=List[ArticleResponse], dependencies=[Depends(RateLimiter(times=60, minutes=1))])
def search_articles(
    search_request: SearchRequest,
    db: Session = Depends(get_db)
):
    """
    Advanced search and filtering for articles.
    
    Supports:
    - Full-text search in headlines and summaries
    - Filtering by category, source, date range
    - Citizen journalism filter
    - Pagination with skip/limit
    
    Args:
        search_request: Search parameters
        db: Database session
    
    Returns:
        List[ArticleResponse]: Matching articles sorted by recency
    """
    try:
        query = db.query(Article).filter(Article.status == "published")
        
        # Text search in headline and summary (case-insensitive)
        if search_request.query:
            search_term = f"%{search_request.query.lower()}%"
            query = query.filter(
                or_(
                    Article.headline.ilike(search_term),
                    Article.summary.ilike(search_term)
                )
            )
        
        # Filter by category (case-insensitive)
        if search_request.category:
            query = query.filter(
                Article.category.ilike(f"%{search_request.category}%")
            )
        
        # Filter by source (case-insensitive)
        if search_request.source:
            query = query.filter(
                Article.source_name.ilike(f"%{search_request.source}%")
            )
        
        # Filter by date range
        if search_request.days_back:
            cutoff_date = datetime.utcnow() - timedelta(days=search_request.days_back)
            query = query.filter(Article.published_at >= cutoff_date)
        
        # Filter citizen only
        if search_request.citizen_only:
            query = query.filter(Article.is_citizen_post == True)
        
        # Apply sorting and pagination
        articles = (
            query
            .order_by(desc(Article.published_at))
            .offset(search_request.skip)
            .limit(search_request.limit)
            .all()
        )
        
        return articles
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Search failed: {str(e)}"
        )

@router.get("/search/categories", response_model=List[str])
def get_categories(db: Session = Depends(get_db)):
    """
    Get list of all unique article categories.
    Useful for building category filter dropdowns.
    """
    try:
        categories = db.query(Article.category).distinct().all()
        category_list = sorted([cat[0] for cat in categories if cat[0]])
        return category_list
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch categories: {str(e)}"
        )

@router.get("/search/sources", response_model=List[str])
def get_sources(db: Session = Depends(get_db)):
    """
    Get list of all unique article sources.
    Useful for building source filter dropdowns.
    """
    try:
        sources = db.query(Article.source_name).distinct().all()
        source_list = sorted([src[0] for src in sources if src[0]])
        return source_list
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch sources: {str(e)}"
        )
