from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from datetime import datetime
from backend.core.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    role = Column(String, default="consumer") # consumer, citizen_journalist, admin
    created_at = Column(DateTime, default=datetime.utcnow)

    saved_articles = relationship("SavedArticle", back_populates="user", cascade="all, delete")

class Article(Base):
    __tablename__ = "articles"

    id = Column(Integer, primary_key=True, index=True)
    headline = Column(String, nullable=False)
    summary = Column(Text, nullable=False)
    original_url = Column(String, nullable=True) 
    source_name = Column(String, nullable=False)
    thumbnail_url = Column(String, nullable=True)
    category = Column(String, default="General")
    status = Column(String, default="pending") # pending, published, rejected
    
    published_at = Column(DateTime, default=datetime.utcnow, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Status
    is_citizen_post = Column(Boolean, default=False)
    
    # Relationships
    saves = relationship("SavedArticle", back_populates="article", cascade="all, delete")

class SavedArticle(Base):
    """
    Mapping table to track which users have saved which articles.
    Crucial for the 7-day data retention policy.
    """
    __tablename__ = "saved_articles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    article_id = Column(Integer, ForeignKey("articles.id", ondelete="CASCADE"), nullable=False, index=True)
    saved_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="saved_articles")
    article = relationship("Article", back_populates="saves")

    # Ensure a user can't save the same article twice
    __table_args__ = (
        Index('idx_user_article_unique', 'user_id', 'article_id', unique=True),
    )
