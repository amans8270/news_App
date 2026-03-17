import sys
import os

# Add the project root to sys.path so we can import the backend package
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from backend.core.database import SessionLocal, engine, Base
from backend.models.schemas import Article
from datetime import datetime

def seed_data():
    # Create tables if they don't exist (important for SQLite)
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        # Check if we already have articles
        count = db.query(Article).count()
        if count > 0:
            print(f"Database already has {count} articles. Skipping seed.")
            return

        print("Seeding initial news articles...")
        
        initial_articles = [
            {
                "headline": "AI Discovery: New Neural Network Architecture Reduces Power Consumption by 50%",
                "summary": "Researchers at the Global Tech Institute have unveiled a breakthrough in AI efficiency. The new architecture, dubbed 'Nano-Pulse', mimic biological synapses more closely than ever before, potentially enabling advanced AI on wearable devices without battery drain.",
                "source_name": "Tech Daily",
                "thumbnail_url": "https://images.unsplash.com/photo-1677442136019-21780ecad995?q=80&w=1000&auto=format&fit=crop",
                "category": "Technology",
                "status": "published",
                "is_citizen_post": False
            },
            {
                "headline": "Historic Climate Accord Signed in Geneva",
                "summary": "Delegates from 190 countries have reached a final agreement on carbon emissions targets. The 'Geneva Protocol' sets legally binding limits on methane production and establishes a global fund for reforestation initiatives in developing nations.",
                "source_name": "Global News",
                "thumbnail_url": "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=1000&auto=format&fit=crop",
                "category": "World",
                "status": "published",
                "is_citizen_post": False
            },
            {
                "headline": "Local Community Garden Wins 'Urban Green' Award",
                "summary": "The Willow Creek Community Garden has been recognized for its innovative rooftop irrigation system. The project, run entirely by volunteers, now provides fresh produce to over 200 local families while reducing urban heat island effects.",
                "source_name": "Community Voice",
                "thumbnail_url": "https://images.unsplash.com/photo-1466692476868-aef1dfb1e835?q=80&w=1000&auto=format&fit=crop",
                "category": "Local",
                "status": "published",
                "is_citizen_post": True
            },
            {
                "headline": "SpaceX Successfully Lands Starship on Mars (Simulated Test)",
                "summary": "A full-scale simulation at the Boca Chica facility demonstrated the precisely controlled landing sequence required for Martian descent. Engineers praised the performance of the upgraded Raptor engines in the final landing phase.",
                "source_name": "Space Insight",
                "thumbnail_url": "https://images.unsplash.com/photo-1517976487492-5750f3195933?q=80&w=1000&auto=format&fit=crop",
                "category": "Science",
                "status": "published",
                "is_citizen_post": False
            }
        ]

        for art_data in initial_articles:
            article = Article(**art_data)
            db.add(article)
        
        db.commit()
        print("Successfully seeded database with 4 articles.")
        
    except Exception as e:
        print(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_data()
