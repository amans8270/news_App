# Quick Start Guide - AI News Platform

## 🚀 5-Minute Setup

### Prerequisites Check
```bash
# Verify dependencies
python --version        # Should be 3.9+
node --version          # Should be 18+
postgres --version      # Should be installed
redis-cli --version     # Should be installed
```

### 1. Start Services

**Option A: Docker (Recommended)**
```bash
docker-compose up -d
# Services ready in ~30 seconds
```

**Option B: Local**
```bash
# Ensure PostgreSQL and Redis are running
# Windows: Start Docker Desktop or native services
# macOS/Linux: brew services start postgresql@15 && redis-server
```

### 2. Backend Setup

```bash
# Install dependencies
pip install -r backend/requirements.txt

# Apply database migrations
alembic upgrade head

# Start server
python -m uvicorn backend.main:app --reload --port 8000

# API is now at http://localhost:8000
# Browse docs at http://localhost:8000/docs
```

### 3. Mobile Setup

```bash
cd mobile
npm install
npm start
# Choose Android, iOS, or Web from the menu
```

---

## 📱 Quick API Test

### Get Access Token
```bash
# Use any Google OAuth token or manually test with:
curl -X GET http://localhost:8000/health
# Should return: {"status": "ok"}
```

### Get News Feed
```bash
curl -X GET http://localhost:8000/api/v1/feed?skip=0&limit=10 \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Search Articles
```bash
curl -X POST http://localhost:8000/api/v1/search \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "technology",
    "category": "Technology",
    "days_back": 7
  }'
```

### Submit Citizen News
```bash
curl -X POST http://localhost:8000/api/v1/articles \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "headline": "Breaking News Title",
    "summary": "Full details of the news story...",
    "category": "Breaking",
    "status": "pending"
  }'
```

---

## 🗄️ Database Operations

### Access PostgreSQL
```bash
psql -U newsadmin -d news_db -h localhost

# Common queries
SELECT COUNT(*) FROM articles;
SELECT * FROM users;
SELECT * FROM saved_articles WHERE user_id = 1;

# Exit with \q
```

### View Redis
```bash
redis-cli

# Common commands
PING                    # Test connection
DBSIZE                  # See number of keys
KEYS *                  # List all keys
GET access_token_123    # Get a value
FLUSHDB                 # Clear all data (caution!)

# Exit with EXIT
```

---

## 🧪 Run Tests

### Syntax Validation
```bash
# Check all Python files for errors
python -m py_compile backend/main.py backend/api/*.py

# Should complete silently if all good
```

### Integration Tests
```bash
python test_auth_db.py
# Validates database, Redis, JWT, and APIs
```

---

## 📊 Monitor Health

### Check Database
```bash
psql -U newsadmin -d news_db -h localhost
\dt                     # List tables
\d articles             # Show articles schema
SELECT COUNT(*) FROM articles;
```

### Check Redis
```bash
redis-cli
PING
DBSIZE
MONITOR   # Real-time command monitor
```

### Check API
```bash
curl http://localhost:8000/health
# Should return: {"status": "ok"}

curl http://localhost:8000/api/v1/search/categories
# Should return list of categories
```

---

## 📝 Development Workflow

### Making Backend Changes
```bash
# 1. Edit files in backend/
# 2. Server auto-reloads (if using --reload flag)
# 3. Test via http://localhost:8000/docs

# If models changed, create migration:
alembic revision --autogenerate -m "Describe change"
alembic upgrade head
```

### Making Mobile Changes
```bash
# 1. Edit files in mobile/
# 2. Changes hot-reload in Expo
# 3. Test on emulator or device

# Restart if needed:
npm start    # Press 'r' to reload
```

### Database Schema Changes
```bash
# 1. Update models in backend/models/schemas.py
# 2. Generate migration:
alembic revision --autogenerate -m "Add new field"
# 3. Review migration in backend/alembic/versions/
# 4. Apply migration:
alembic upgrade head
```

---

## 🐛 Common Issues

| Issue | Solution |
|-------|----------|
| `PostgreSQL connection refused` | Run: `docker-compose up -d db` or start PostgreSQL service |
| `Redis connection error` | Run: `docker-compose up -d redis` or start Redis service |
| `Port 8000 already in use` | Kill process: `lsof -ti:8000 \| xargs kill -9` (macOS/Linux) |
| `ModuleNotFoundError` | Run: `pip install -r backend/requirements.txt` |
| `Migration conflicts` | Rollback: `alembic downgrade -1` then resolve conflicts |

---

## 📚 File Structure

```
NEWSAPP/
├── backend/
│   ├── main.py                 # FastAPI app entry
│   ├── api/
│   │   ├── routes.py          # All endpoints (feed, search, articles)
│   │   ├── auth.py            # Authentication endpoints
│   │   └── deps.py            # Dependencies (JWT, DB)
│   ├── core/
│   │   ├── config.py          # Settings & env variables
│   │   ├── database.py        # SQLAlchemy setup
│   │   └── security.py        # JWT & password hashing
│   ├── models/
│   │   └── schemas.py         # Database models
│   ├── worker/
│   │   └── tasks.py           # Celery tasks (news ingestion)
│   ├── services/
│   │   ├── ai_agent.py        # LangGraph AI summarization
│   │   └── ingestion.py       # News API ingestion
│   ├── tests/                 # Test directory
│   ├── alembic/               # Database migrations
│   └── requirements.txt        # Python dependencies
├── mobile/
│   ├── App.js                 # Main React Native component
│   ├── package.json           # Node dependencies
│   └── assets/                # Images, fonts
├── docker-compose.yml         # PostgreSQL & Redis services
├── ARCHITECTURE.md            # System design document
├── TESTING.md                 # Detailed testing guide
├── .env                       # Environment variables
└── .gitignore

```

---

## 🔗 Important Endpoints

```
Backend:
POST   /api/v1/auth/google              - Google login
GET    /api/v1/health                   - Health check
GET    /api/v1/feed                     - News feed (paginated)
POST   /api/v1/search                   - Search articles
GET    /api/v1/search/categories        - Filter categories
GET    /api/v1/search/sources           - Filter sources
POST   /api/v1/articles                 - Submit citizen news
POST   /api/v1/articles/{id}/save       - Save article
GET    /api/v1/saved-news               - Get saved articles

Docs:
GET    /docs                            - Swagger UI
GET    /redoc                           - ReDoc
GET    /openapi.json                    - OpenAPI spec
```

---

## 📱 Mobile Features

- ✅ Google OAuth authentication
- ✅ News feed with pagination
- ✅ Save articles to personal list
- ✅ Submit citizen news
- ✅ Search & filter articles
- ✅ Dark mode UI
- ✅ Seamless JWT injection via interceptor

---

## 🎯 Next Actions

1. **Local Development**: Run `npm start` in mobile/ and backend server
2. **API Testing**: Use `/docs` endpoint for interactive testing
3. **Database**: Run migrations with `alembic upgrade head`
4. **Mobile**: Test on Expo Go or build APK
5. **CI/CD**: Set up GitHub Actions for automated testing

---

## 💡 Tips

- Use `http://localhost:8000/docs` for API exploration
- Check logs with `docker-compose logs -f` for Docker services
- Enable SQLAlchemy echo in `config.py` for SQL debugging
- Use `redis-cli MONITOR` to watch Redis commands in real-time
- Keep `.env` file secure (don't commit API keys)

---

**Questions? Check TESTING.md for comprehensive documentation.**
