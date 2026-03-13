import os
import requests
from typing import List, Dict, Any
from backend.core.config import settings

def fetch_top_headlines(limit: int = 10, category: str = "general", language: str = "en") -> List[Dict[str, Any]]:
    """
    Fetch trending news articles using Mediastack API.
    """
    if not settings.MEDIASTACK_API_KEY or settings.MEDIASTACK_API_KEY == "YOUR_MEDIASTACK_API_KEY":
        print("[-] Error: MEDIASTACK_API_KEY is not configured.")
        return []
        
    url = "http://api.mediastack.com/v1/news"
    params = {
        "access_key": settings.MEDIASTACK_API_KEY,
        "languages": language,
        "categories": category,
        "limit": limit,
        "sort": "published_desc"
    }

    try:
        response = requests.get(url, params=params)
        response.raise_for_status()
        data = response.json()
        
        articles = []
        for item in data.get("data", []):
            # Only include articles that have a URL and description
            if item.get("url") and item.get("description"):
                articles.append({
                    "title": item.get("title"),
                    "url": item.get("url"),
                    "source": item.get("source"),
                    "category": item.get("category", category),
                    "thumbnail_url": item.get("image")
                })
        return articles
    except Exception as e:
        print(f"[-] Failed to fetch news from Mediastack: {e}")
        return []

if __name__ == "__main__":
    # Test script for isolated ingestion logic
    print("[*] Fetching top headlines from Mediastack...")
    news = fetch_top_headlines(limit=3)
    for n in news:
        print(f"- {n['title']} ({n['source']})")
