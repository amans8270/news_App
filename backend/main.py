from fastapi import FastAPI
from backend.core.config import settings
from backend.api import routes, auth
import redis.asyncio as redis
from fastapi_limiter import FastAPILimiter

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"/api/v1/openapi.json"
)

app.include_router(routes.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])

@app.on_event("startup")
async def startup_db():
    from backend.core.database import Base, engine
    Base.metadata.create_all(bind=engine)
    
    # Initialize FastAPILimiter
    redis_conn = redis.from_url(settings.REDIS_URL, encoding="utf8", decode_responses=True)
    await FastAPILimiter.init(redis_conn)

@app.get("/health")
def health_check():
    return {"status": "ok"}
