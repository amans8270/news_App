import logging
from datetime import datetime, timedelta
from typing import List, Dict

from celery import shared_task
from langchain_groq import ChatGroq
from langchain.prompts import PromptTemplate
import requests

from backend.core.config import settings
from backend.core.database import SessionLocal
from backend.models.schemas import Article, SavedArticle
from sqlalchemy import select, delete

logger = logging.getLogger(__name__)

# --- LangChain Groq Setup ---
# Using Mixtral via Groq for ultra-fast inference
llm = ChatGroq(
    temperature=0.2,
    groq_api_key=settings.GROQ_API_KEY,
    model_name="mixtral-8x7b-32768"
)

# 60-Word Summary Prompt
summary_prompt = PromptTemplate(
    input_variables=["headline", "content"],
    template="""
    You are an expert news editor. Summarize the following news article into EXACTLY 60 words or less.
    Focus only on the most critical facts. Do not use filler words.
    
    Headline: {headline}
    Content: {content}
    
    Summary (Max 60 words):
    """
)
chain = summary_prompt | llm

@shared_task(name="backend.worker.tasks.ingest_news")
def ingest_news():
    """
    Fetches latest news from Massive.com, summarizes it, and stores in DB.
    Triggered periodically via Celery Beat.
    """
    try:
        logger.info("Starting NewsAPI Ingestion...")
        response = requests.get(
            "https://api.massive.com/v2/reference/news",
            headers={"Authorization": f"Bearer {settings.NEWSAPI_KEY}"}
        )
        response.raise_for_status()
        articles_data = response.json().get('results', [])
        
        db = SessionLocal()
        
        for item in articles_data:
            # Prevent duplicates by checking URL
            if db.query(Article).filter(Article.original_url == item.get('article_url')).first():
                continue
                
            headline = item.get('title', 'No Title')
            content = item.get('description', '')
            
            # Generate AI Summary using LangChain + Groq
            # Note: We fallback to original content if Groq key isn't set yet
            if settings.GROQ_API_KEY:
                ai_response = chain.invoke({"headline": headline, "content": content})
                summary = ai_response.content
            else:
                summary = content[:300] + "..." # Fallback mock

            # Create Database Record
            new_article = Article(
                title=headline,
                original_url=item.get('article_url'),
                source_name=item.get('publisher', {}).get('name', 'Unknown'),
                image_url=item.get('image_url'),
                category=item.get('tickers', ['General'])[0] if item.get('tickers') else 'General',
                summary_60_words=summary,
                published_at=datetime.strptime(item.get('published_utc'), "%Y-%m-%dT%H:%M:%SZ") if item.get('published_utc') else datetime.utcnow()
            )
            
            db.add(new_article)
            logger.info(f"Ingested Article: {headline}")
            
        db.commit()
    except Exception as e:
        logger.error(f"Failed to ingest news: {e}")
    finally:
        db.close()


@shared_task(name="backend.worker.tasks.cleanup_old_articles")
def cleanup_old_articles():
    """
    Data Retention Policy Task.
    Deletes any article older than 7 days UNLESS it has been saved by at least one user.
    """
    try:
        logger.info("Starting Daily Data Retention Cleanup...")
        db = SessionLocal()
        
        seven_days_ago = datetime.utcnow() - timedelta(days=7)
        
        # Subquery to find all article IDs that HAVE been saved
        saved_article_ids_subquery = select(SavedArticle.article_id)
        
        # Query to find articles older than 7 days AND NOT in the saved_article_ids subquery
        articles_to_delete = select(Article.id).where(
            Article.created_at < seven_days_ago,
            Article.id.not_in(saved_article_ids_subquery)
        )
        
        # Delete them
        result = db.execute(
            delete(Article).where(Article.id.in_(articles_to_delete))
        )
        db.commit()
        
        deleted_count = result.rowcount
        logger.info(f"Cleanup Complete. Deleted {deleted_count} unsaved articles older than 7 days.")
        
    except Exception as e:
        logger.error(f"Failed to cleanup old articles: {e}")
    finally:
        db.close()
