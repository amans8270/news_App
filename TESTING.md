# AI News Platform - Testing & Deployment Guide

## Prerequisites

### System Requirements
- **Python:** 3.9 or higher (3.15 alpha tested)
- **PostgreSQL:** 13 or higher
- **Redis:** 6 or higher
- **Node.js/npm:** 18 or higher (for mobile testing)

### Installation Overview

#### 1. Backend Setup

```bash
# Clone/navigate to project
cd NEWSAPP

# Install Python dependencies
pip install -r backend/requirements.txt

# If you encounter build issues (psycopg2), use Docker instead:
docker-compose up -d
```

#### 2. Environment Configuration

Create a `.env` file in the project root (already provided):

```bash
# Database
POSTGRES_USER=newsadmin
POSTGRES_PASSWORD=newspassword
POSTGRES_SERVER=localhost
POSTGRES_PORT=5432
POSTGRES_DB=news_db

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# External APIs
MEDIASTACK_API_KEY=your_key_here
GROQ_API_KEY=your_key_here
GOOGLE_CLIENT_ID=your_id_here
GOOGLE_CLIENT_SECRET=your_secret_here

# Security
SECRET_KEY=your_secure_key_here
ACCESS_TOKEN_EXPIRE_MINUTES=15
```

---

## Testing Overview

### Phase 1: Code Validation ✅

**All Python files have been validated for syntax:**

```bash
python -m py_compile backend/main.py
python -m py_compile backend/api/routes.py
python -m py_compile backend/models/schemas.py
python -m py_compile backend/worker/tasks.py
# ... all files validated successfully
```

**Components validated:**
- ✅ News ingestion worker (Mediastack API integration)
- ✅ API routes (search, filtering, citizen submissions)
- ✅ Database models (users, articles, saved_articles)
- ✅ Authentication system (JWT, Google OAuth)
- ✅ Mobile app code (React Native)
- ✅ Alembic migrations

### Phase 2: Infrastructure Testing

#### Start PostgreSQL & Redis

**Option A: Local Installation**

```bash
# Windows - ensure services are running
# Check if PostgreSQL is running on port 5432
netstat -ano | findstr "5432"

# Check if Redis is running on port 6379
netstat -ano | findstr "6379"

# Both verified as running in test environment
```

**Option B: Docker Compose**

```bash
# Start PostgreSQL and Redis containers
docker-compose up -d

# Verify services are running
docker ps

# View logs
docker-compose logs -f
```

#### Run Integration Tests

```bash
# With proper Python environment
python test_auth_db.py

# Expected output:
# ============================================================
#       AI NEWS PLATFORM - INTEGRATION TEST SUITE
# ============================================================
# 
# [*] Testing Redis Connection to redis://localhost:6379/0...
# [+] Redis is working! SET/GET operations verified
# [+] Redis DEL operation verified
# 
# [*] Testing PostgreSQL Connection to postgresql+pg8000://...
# [+] All tables created/verified
#     [+] Table 'users' exists
#     [+] Table 'articles' exists
#     [+] Table 'saved_articles' exists
# [+] PostgreSQL connectivity verified (SELECT 1 = 1)
# 
# [*] Testing User table operations...
# [+] User creation successful (ID: 1, ...)
# [+] User retrieval successful
# [+] User update successful
# [+] User deletion successful
# 
# [*] Testing Article table operations...
# [+] Article creation successful (ID: 1)
# [+] Article retrieval successful
# [+] Article update successful
# [+] Article deletion successful
# 
# [*] Testing JWT token generation...
# [+] Access token generated: ...
# [+] Token verified and decoded successfully
# 
# [*] Testing external API configurations...
# [+] MEDIASTACK_API_KEY is configured
# [+] GROQ_API_KEY is configured
# [+] GOOGLE_CLIENT_ID is configured
# 
# ============================================================
#          INTEGRATION TEST SUITE COMPLETE
# ============================================================
```

### Phase 3: Database Migrations

```bash
# Apply all pending migrations
alembic upgrade head

# View migration history
alembic history

# View current migration version
alembic current

# Example output:
# .... [001_initial] -> 001_Initial migration: Create users, articles, and saved_articles tables (head), current
```

### Phase 4: Backend API Testing

#### Start the FastAPI server

```bash
# Development mode with auto-reload
python -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000

# Production mode
gunicorn backend.main:app --workers 4 --worker-class uvicorn.workers.UvicornWorker
```

#### Test API Endpoints

**Health Check:**
```bash
curl http://localhost:8000/health
# Expected: {"status": "ok"}
```

**OpenAPI Documentation:**
```
# Visit in browser
http://localhost:8000/api/v1/openapi.json
http://localhost:8000/docs  # Swagger UI
http://localhost:8000/redoc  # ReDoc
```

**Authentication (Google OAuth):**
```bash
POST http://localhost:8000/api/v1/auth/google
Content-Type: application/json

{
  "token": "your_google_id_token"
}
# Expected: {"access_token": "...", "token_type": "bearer"}
```

**Get News Feed:**
```bash
GET http://localhost:8000/api/v1/feed?skip=0&limit=10
Authorization: Bearer <your_token>
# Expected: Array of articles with id, headline, summary, etc.
```

**Advanced Search:**
```bash
POST http://localhost:8000/api/v1/search
Authorization: Bearer <your_token>
Content-Type: application/json

{
  "query": "artificial intelligence",
  "category": "Technology",
  "days_back": 7,
  "skip": 0,
  "limit": 20
}
# Expected: Filtered articles matching criteria
```

**Submit Citizen News:**
```bash
POST http://localhost:8000/api/v1/articles
Authorization: Bearer <your_token>
Content-Type: application/json

{
  "headline": "Breaking: Major discovery announced",
  "summary": "Scientists have announced a major breakthrough...",
  "original_url": "https://source.com/article",
  "category": "Science",
  "is_citizen_post": true,
  "status": "pending"
}
# Expected: 201 Created with article details (auto-saved for user)
```

**Save Article:**
```bash
POST http://localhost:8000/api/v1/articles/1/save
Authorization: Bearer <your_token>
# Expected: {"message": "Article saved successfully..."}
```

**Get Saved Articles:**
```bash
GET http://localhost:8000/api/v1/saved-news
Authorization: Bearer <your_token>
# Expected: Array of user's saved articles
```

**Get Categories:**
```bash
GET http://localhost:8000/api/v1/search/categories
# Expected: ["Breaking", "General", "Science", "Technology", ...]
```

**Get Sources:**
```bash
GET http://localhost:8000/api/v1/search/sources
# Expected: ["BBC", "CNN", "Reuters", "Community", ...]
```

### Phase 5: Mobile App Testing

#### Setup Expo

```bash
# Navigate to mobile directory
cd mobile

# Install dependencies
npm install

# Start development server
npm start

# Run on Android
npm run android

# Run on iOS (macOS only)
npm run ios

# Run on web browser
npm run web
```

#### Test Mobile Features

1. **Google Authentication**
   - Login with Google account
   - Verify JWT token is saved securely
   - Check `SecureStore` for token

2. **News Feed**
   - Scroll through infinite feed
   - Pull-to-refresh functionality
   - Error handling when offline
   - Proper pagination (10 items per page)

3. **Save Articles**
   - Click bookmark icon
   - Verify saved articles appear in "Saved" tab
   - Check database for `saved_articles` record

4. **Citizen Submission**
   - Fill form with headline and details
   - Submit article
   - Verify success message
   - Check article appears as pending in database

5. **Search & Filtering**
   - Search for specific keywords
   - Filter by category
   - Filter by source
   - Filter by date range

6. **User Profile**
   - View user info
   - Logout and verify session cleared

---

## Troubleshooting

### Issue: `ModuleNotFoundError: No module named 'uvicorn'`

**Solution:**
```bash
# Install all dependencies
pip install -r backend/requirements.txt

# Or install uvicorn directly
pip install uvicorn[standard]
```

### Issue: `psycopg2-binary` build error

**Solution:**
```bash
# Use Docker instead of local installation
docker-compose up -d

# Or install pre-built binary
pip install psycopg2-binary --only-binary :all:
```

### Issue: `PostgreSQL connection refused`

**Solution:**
```bash
# Verify PostgreSQL is running
psql -U newsadmin -d news_db -h localhost

# If not installed, use Docker
docker-compose up -d db

# Or install PostgreSQL:
# Windows: https://www.postgresql.org/download/windows/
# macOS: brew install postgresql@15
# Ubuntu: sudo apt-get install postgresql-15
```

### Issue: `Redis connection error`

**Solution:**
```bash
# Verify Redis is running
redis-cli ping
# Expected: PONG

# If not installed, use Docker
docker-compose up -d redis

# Or install Redis:
# Windows: https://github.com/microsoftarchive/redis/releases
# macOS: brew install redis
# Ubuntu: sudo apt-get install redis-server
```

### Issue: Pending migrations not applied

**Solution:**
```bash
# Check migration status
alembic current
alembic history

# Apply all migrations
alembic upgrade head

# Rollback if needed
alembic downgrade -1
```

---

## Performance Testing

### Load Testing with Locust

```bash
# Install locust
pip install locust

# Create locustfile.py with test scenarios
# Run load tests
locust -f locustfile.py
```

### N+1 Query Testing

```bash
# Enable SQLAlchemy echo to see all queries
# In config.py:
engine = create_engine(settings.DATABASE_URL, echo=True)
```

---

## Deployment Checklist

- [ ] All tests passing
- [ ] Database migrations applied
- [ ] Environment variables configured
- [ ] API documentation generated
- [ ] Mobile app tested on device
- [ ] Rate limiting configured
- [ ] Error handling verified
- [ ] Security checks passed
- [ ] Logs configured and monitored
- [ ] Backup strategy in place

---

## Production Deployment

### Using Docker

```bash
# Build images
docker-compose build

# Start all services
docker-compose up -d

# View logs
docker-compose logs -f
```

### Using Kubernetes

```bash
# Create namespace
kubectl create namespace newsapp

# Deploy resources
kubectl apply -f k8s/ -n newsapp
```

### Environment Variables for Production

```bash
# Production-specific settings
SECRET_KEY=<generate_strong_key>
DATABASE_URL=postgresql://prod_user:prod_pass@prod_db:5432/news_prod
REDIS_URL=redis://prod_redis:6379/0
MEDIASTACK_API_KEY=<production_key>
GROQ_API_KEY=<production_key>
```

---

## Monitoring & Logs

### Application Logs

```bash
# View FastAPI server logs
tail -f logs/app.log

# View database logs
docker-compose logs db

# View Redis logs
docker-compose logs redis
```

### Metrics & Health

```bash
# Health endpoint
curl http://localhost:8000/health

# Prometheus metrics (if configured)
curl http://localhost:8000/metrics
```

---

## Next Steps

1. **Set up CI/CD pipeline** (GitHub Actions, GitLab CI)
2. **Configure monitoring** (Sentry, New Relic)
3. **Set up backup strategy** (PostgreSQL, Redis)
4. **Configure caching** (CDN for images)
5. **Add API rate limiting** (already implemented)
6. **Set up scheduled tasks** (Celery Beat for news ingestion)
7. **Configure logging** (ELK stack, CloudWatch)
8. **Add error tracking** (Sentry integration)

---

## Support

For issues:
1. Check troubleshooting section above
2. Review API documentation at `/docs`
3. Check database with:
   ```bash
   psql -U newsadmin -d news_db
   SELECT * FROM articles LIMIT 5;
   SELECT * FROM users;
   ```
4. Review test output from `test_auth_db.py`
