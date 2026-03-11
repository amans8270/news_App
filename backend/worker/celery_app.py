import os
from celery import Celery
from celery.schedules import crontab
from backend.core.config import settings

# Initialize Celery
# We use Redis as both the broker (message queue) and backend (result store)
celery_app = Celery(
    "news_worker",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL
)

celery_app.conf.update(
    task_serializer='json',
    accept_content=['json'],
    result_serializer='json',
    timezone='UTC',
    enable_utc=True,
)

# Define Periodic Tasks (Cron Jobs)
celery_app.conf.beat_schedule = {
    # 1. Fetch Latest News from Massive API every 30 minutes
    'fetch-latest-financial-news': {
        'task': 'backend.worker.tasks.ingest_news',
        'schedule': crontab(minute='*/30'), 
    },
    
    # 2. Daily Database Cleanup: Delete unsaved news older than 7 days
    'cleanup-old-unsaved-news': {
        'task': 'backend.worker.tasks.cleanup_old_articles',
        
        # Run at 2:00 AM UTC every day
        'schedule': crontab(minute=0, hour=2), 
    },
}

# Auto-discover tasks in the tasks.py file
celery_app.autodiscover_tasks(['backend.worker'])
