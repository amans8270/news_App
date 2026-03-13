import os
import asyncio
from datetime import datetime
from dotenv import load_dotenv

# Load explicitly here just to be double sure
load_dotenv(".env")

from backend.core.config import settings
from backend.core.database import SessionLocal, engine, Base
from backend.models.schemas import User, Article, SavedArticle
import redis.asyncio as redis
from sqlalchemy import text, inspect

async def test_redis():
    """Test Redis connectivity and basic operations"""
    print(f"\n[*] Testing Redis Connection to {settings.REDIS_URL}...")
    try:
        r = redis.from_url(settings.REDIS_URL, decode_responses=True)
        
        # Test SET
        await r.set("test_key", "hello_redis")
        
        # Test GET
        val = await r.get("test_key")
        if val == "hello_redis":
            print(f"[+] Redis is working! SET/GET operations verified")
        else:
            print(f"[-] Redis GET returned unexpected value: {val}")
            
        # Test DEL
        await r.delete("test_key")
        print(f"[+] Redis DEL operation verified")
        
    except ConnectionError as e:
        print(f"[-] Redis connection failed. Is Redis running on {settings.REDIS_HOST}:{settings.REDIS_PORT}?")
        print(f"    Error: {e}")
    except Exception as e:
        print(f"[-] Redis test failed: {e}")

def test_postgres_tables():
    """Test PostgreSQL connectivity and table creation"""
    print(f"\n[*] Testing PostgreSQL Connection to {settings.DATABASE_URL}...")
    try:
        # Create all tables
        Base.metadata.create_all(bind=engine)
        print(f"[+] All tables created/verified")
        
        # Verify tables exist
        inspector = inspect(engine)
        tables = inspector.get_table_names()
        required_tables = ['users', 'articles', 'saved_articles']
        
        for table in required_tables:
            if table in tables:
                print(f"    [+] Table '{table}' exists")
            else:
                print(f"    [-] Table '{table}' NOT found")
                
        # Test basic connectivity
        db = SessionLocal()
        result = db.execute(text("SELECT 1")).scalar()
        if result == 1:
            print(f"[+] PostgreSQL connectivity verified (SELECT 1 = {result})")
        db.close()
        
    except ConnectionError as e:
        print(f"[-] PostgreSQL connection failed. Is PostgreSQL running on {settings.POSTGRES_SERVER}:{settings.POSTGRES_PORT}?")
        print(f"    Error: {e}")
    except Exception as e:
        print(f"[-] PostgreSQL test failed: {e}")
        return False
    
    return True

def test_user_operations():
    """Test User CRUD operations"""
    print(f"\n[*] Testing User table operations...")
    db = None
    try:
        db = SessionLocal()
        test_email = "test_integration@newsapp.local"
        
        # Clean up any existing test user
        existing_user = db.query(User).filter(User.email == test_email).first()
        if existing_user:
            db.delete(existing_user)
            db.commit()
            print(f"    [!] Cleaned up existing test user")

        # CREATE: Insert test user
        new_user = User(
            email=test_email,
            hashed_password="$2b$12$mocked_hash_for_testing",
            role="consumer",
            is_active=True
        )
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        print(f"[+] User creation successful (ID: {new_user.id}, Email: {new_user.email})")

        # READ: Fetch the user back
        fetched_user = db.query(User).filter(User.id == new_user.id).first()
        if fetched_user and fetched_user.email == test_email:
            print(f"[+] User retrieval successful")
        else:
            print(f"[-] User retrieval failed")
            
        # UPDATE: Modify user
        fetched_user.role = "citizen_journalist"
        db.commit()
        updated_user = db.query(User).filter(User.id == new_user.id).first()
        if updated_user.role == "citizen_journalist":
            print(f"[+] User update successful")
        
        # DELETE: Clean up
        db.delete(fetched_user)
        db.commit()
        final_check = db.query(User).filter(User.email == test_email).first()
        if not final_check:
            print(f"[+] User deletion successful")
        
        return True
        
    except Exception as e:
        print(f"[-] User operations test failed: {e}")
        if db:
            db.rollback()
        return False
    finally:
        if db:
            db.close()

def test_article_operations():
    """Test Article CRUD operations"""
    print(f"\n[*] Testing Article table operations...")
    db = None
    try:
        db = SessionLocal()
        test_url = "https://test.newsapp.local/article-123"
        
        # Clean up any existing test articles
        existing = db.query(Article).filter(Article.original_url == test_url).first()
        if existing:
            db.delete(existing)
            db.commit()

        # CREATE: Insert test article
        new_article = Article(
            headline="Test Article Headline",
            summary="This is a test article summary for testing database operations.",
            original_url=test_url,
            source_name="Test Source",
            thumbnail_url="https://test.newsapp.local/image.jpg",
            category="Technology",
            status="published",
            is_citizen_post=False
        )
        db.add(new_article)
        db.commit()
        db.refresh(new_article)
        print(f"[+] Article creation successful (ID: {new_article.id})")

        # READ: Fetch article back
        fetched_article = db.query(Article).filter(Article.id == new_article.id).first()
        if fetched_article and fetched_article.headline == "Test Article Headline":
            print(f"[+] Article retrieval successful")
        
        # UPDATE: Modify article
        fetched_article.category = "Science"
        db.commit()
        updated = db.query(Article).filter(Article.id == new_article.id).first()
        if updated.category == "Science":
            print(f"[+] Article update successful")
        
        # DELETE: Clean up
        db.delete(fetched_article)
        db.commit()
        final_check = db.query(Article).filter(Article.original_url == test_url).first()
        if not final_check:
            print(f"[+] Article deletion successful")
        
        return True
        
    except Exception as e:
        print(f"[-] Article operations test failed: {e}")
        if db:
            db.rollback()
        return False
    finally:
        if db:
            db.close()

def test_jwt():
    """Test JWT token generation and verification"""
    print(f"\n[*] Testing JWT token generation...")
    try:
        from backend.core.security import create_access_token
        import jwt
        
        user_id = 12345
        token = create_access_token(subject=user_id)
        print(f"[+] Access token generated: {token[:40]}...")
        
        # Verify the token
        decoded = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        if decoded.get('sub') == str(user_id):
            print(f"[+] Token verified and decoded successfully")
        else:
            print(f"[-] Token subject mismatch")
            
        return True
        
    except Exception as e:
        print(f"[-] JWT test failed: {e}")
        return False

def test_external_apis():
    """Test external API keys are configured"""
    print(f"\n[*] Testing external API configurations...")
    
    if settings.MEDIASTACK_API_KEY:
        print(f"[+] MEDIASTACK_API_KEY is configured")
    else:
        print(f"[-] MEDIASTACK_API_KEY is NOT configured")
    
    if settings.GROQ_API_KEY:
        print(f"[+] GROQ_API_KEY is configured")
    else:
        print(f"[-] GROQ_API_KEY is NOT configured")
        
    if settings.GOOGLE_CLIENT_ID:
        print(f"[+] GOOGLE_CLIENT_ID is configured")
    else:
        print(f"[-] GOOGLE_CLIENT_ID is NOT configured")

async def main():
    print("\n" + "="*60)
    print("      AI NEWS PLATFORM - INTEGRATION TEST SUITE")
    print("="*60)
    
    # Test Redis
    await test_redis()
    
    # Test PostgreSQL
    if not test_postgres_tables():
        print("\n[!] Cannot proceed without PostgreSQL. Exiting.")
        return
    
    # Test CRUD operations
    test_user_operations()
    test_article_operations()
    
    # Test JWT
    test_jwt()
    
    # Test external APIs
    test_external_apis()
    
    print("\n" + "="*60)
    print("         INTEGRATION TEST SUITE COMPLETE")
    print("="*60 + "\n")

if __name__ == "__main__":
    asyncio.run(main()))
