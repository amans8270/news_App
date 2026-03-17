import logging
from datetime import datetime, timedelta
from typing import List, Dict

from celery import shared_task
from langchain_groq import ChatGroq
from langchain_core.prompts import PromptTemplate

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
    model_name="llama-3.1-8b-instant"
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
    Fetches latest news from Mediastack API, summarizes it, and stores in DB.
    Triggered periodically via Celery Beat (every 15 minutes).
    """
    try:
        logger.info("Starting Mediastack News Ingestion...")
        
        if not settings.MEDIASTACK_API_KEY:
            logger.warning("MEDIASTACK_API_KEY not configured. Skipping ingestion.")
            return
        
        # Fetch from Mediastack API (top 50 recent articles)
        response = requests.get(
            "https://api.mediastack.com/v1/news",
            params={
                "access_key": settings.MEDIASTACK_API_KEY,
                "limit": 50,
                "sort": "published_desc"
            },
            timeout=30
        )
        response.raise_for_status()
        articles_data = response.json().get('data', [])
        
        db = SessionLocal()
        ingested_count = 0
        
        for item in articles_data:
            url = item.get('url')
            
            # Prevent duplicates by checking URL
            if db.query(Article).filter(Article.original_url == url).first():
                logger.debug(f"Article already exists: {url}")
                continue
            
            headline = item.get('title', 'No Title')
            content = item.get('description', '') or item.get('content', '')
            
            # Skip articles without content
            if not content or not content.strip():
                logger.debug(f"Skipping article with no content: {headline}")
                continue
            
            # Generate AI Summary using LangChain + Groq
            summary = content[:300] + "..."  # Default fallback
            try:
                if settings.GROQ_API_KEY:
                    ai_response = chain.invoke({"headline": headline, "content": content})
                    # Ensure we get the content from the response
                    summary = ai_response.content if hasattr(ai_response, 'content') else str(ai_response)
                    logger.debug(f"Generated AI summary for: {headline}")
            except Exception as e:
                logger.warning(f"AI summarization failed for {headline}: {e}. Using fallback.")
                summary = content[:300] + "..."

            # Create Database Record with correct schema
            new_article = Article(
                headline=headline,
                original_url=url,
                source_name=item.get('source', 'Unknown'),
                thumbnail_url=item.get('image'),
                category=item.get('category', 'General'),
                summary=summary,
                status="published",
                is_citizen_post=False,
                published_at=datetime.fromisoformat(item.get('published_at').replace('Z', '+00:00')) 
                           if item.get('published_at') else datetime.utcnow()
            )
            
            db.add(new_article)
            ingested_count += 1
            logger.info(f"Queued for insert: {headline}")
        
        db.commit()
        logger.info(f"Successfully ingested {ingested_count} new articles.")
        
    except requests.exceptions.RequestException as e:
        logger.error(f"API request failed during news ingestion: {e}")
    except Exception as e:
        logger.error(f"Failed to ingest news: {e}", exc_info=True)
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
