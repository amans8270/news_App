import os
from celery import Celery
from backend.core.config import settings
from backend.services.ingestion import fetch_top_headlines
from backend.services.ai_agent import process_news_article
from backend.core.database import SessionLocal
from backend.models.schemas import Article

# Initialize Celery app
celery_app = Celery(
    "news_workers",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
)

# Set up periodic tasks (Celery Beat)
@celery_app.on_after_configure.connect
def setup_periodic_tasks(sender, **kwargs):
    # Poll Mediastack every 30 minutes (1800 seconds)
    sender.add_periodic_task(1800.0, poll_mediastack_task.s(), name='poll mediastack every 30 mins')

@celery_app.task
def poll_mediastack_task():
    """
    Periodic task to fetch new headlines from Mediastack and queue them for AI processing.
    """
    print("[*] polling Mediastack API for new articles...")
    articles = fetch_top_headlines(limit=10)
    
    db = SessionLocal()
    try:
        for item in articles:
            # Check if we already have this article by URL to avoid duplicates
            existing = db.query(Article).filter(Article.original_url == item["url"]).first()
            if not existing:
                print(f"[+] Queuing new article: {item['title']}")
                # Send to the AI Summarization Task
                process_article_task.delay(
                    url=item["url"], 
                    title=item["title"], 
                    thumbnail_url=item.get("thumbnail_url"),
                    category=item.get("category", "general")
                )
            else:
                print(f"[-] Skipping duplicate: {item['title']}")
    finally:
        db.close()

@celery_app.task
def process_article_task(url: str, title: str, thumbnail_url: str, category: str):
    """
    Background task that routes an article through the LangGraph AI Pipeline and saves to Postgres.
    """
    print(f"[*] AI Processing Task Started for: {title}")
    
    # 1. Run through LangGraph pipeline
    result = process_news_article(url, title, thumbnail_url)
    
    # 2. Only save if the graph successfully summarized the article
    if result["status"] == "completed":
        db = SessionLocal()
        try:
            new_article = Article(
                source_name="Mediastack",
                original_url=url,
                headline=result["headline"],
                summary=result["summary"],
                thumbnail_url=thumbnail_url,
                category=category,
                status="published"
            )
            db.add(new_article)
            db.commit()
            print(f"[+] Successfully saved AI summary to Database: {result['headline']}")
        except Exception as e:
            print(f"[-] Database Save Failed: {e}")
        finally:
            db.close()
    else:
        print(f"[-] Discarding article due to AI processing failure: {result['summary']}")
