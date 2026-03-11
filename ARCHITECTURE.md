# AI News Platform - System Architecture Design

## 1. Executive Summary & Product Vision
This document outlines the system architecture for a mobile-first, AI-powered news application designed to scale to millions of users. The platform aggregates news from external APIs, processes articles through an asynchronous AI summarization pipeline (≈60-word summaries), serves them via a highly-optimized, infinitely scrolling feed, and supports citizen journalism with media uploads.

## 2. Technology Stack Decisions

### Frontend
* **Mobile App:** **React Native (Expo)** - Provides native-like performance on both iOS and Android from a single codebase. Expo enables rapid iteration, Over-The-Air (OTA) updates, and simplifies complex gesture handling (e.g., swipeable news cards).
* **Web Client (Optional):** **Next.js** - A React framework offering Server-Side Rendering (SSR) for optimal SEO, crucial for sharing news links cleanly on social media.

### Backend
* **API Framework:** **FastAPI (Python)** - Exceptionally fast, inherently asynchronous, and uniquely suited for AI/ML integrations. It provides automatic OpenAPI documentation and robust input validation via Pydantic.
* **Architecture Style:** **Microservices (or well-structured Modular Monolith initially)** - To support team scaling and fault isolation, core domains (Feed API, AI Pipeline, Ingestion, Users) are decoupled logically or physically.

### Database
* **Primary SQL Database:** **PostgreSQL**
  * *Why?* The platform requires strong relational modeling (Users -> Posts -> Bookmarks) and ACID guarantees, specifically for social features and citizen journalism. PostgreSQL's `JSONB` support elegantly handles unstructured metadata from various news sources without sacrificing relational integrity.
  * *Why not MongoDB?* While MongoDB is flexible, the highly relational nature of a user-driven platform (profiles, likes, shares, verified posts) benefits heavily from PostgreSQL's strict schemas and `JOIN` capabilities.

### Cache & Message Queue
* **Caching:** **Redis** - Essential for sub-300ms API responses backing the fast-scrolling news feed, storing session stores, and rate-limiting counters.
* **Background Workers:** **Celery + Redis** - A reliable, Python-native asynchronous task queue to handle AI summarization, scheduled news ingestion, and media processing without blocking the API. RabbitMQ could be swapped in for more complex routing later.

### Infrastructure & Storage
* **Media Storage:** **Cloudflare R2 (or AWS S3)** - R2 provides S3-compatible object storage with zero egress fees, significantly reducing costs for media-heavy citizen journalism.
* **CDN:** **Cloudflare** - Global edge caching for static assets, images, and videos, paired with robust DDoS protection.
* **Cloud Provider:** **AWS (or GCP)** - The industry standard, leveraging EKS (Kubernetes) for container orchestration, RDS for managed PostgreSQL, and ElastiCache for Redis.

---

## 3. High-Level System Architecture

```mermaid
graph TD
    %% Clients
    Mobile[React Native Mobile App]
    Web[Next.js Web Client]
    
    %% Edge
    CDN[Cloudflare CDN & WAF]
    Mobile --> CDN
    Web --> CDN
    
    %% Load Balancer & API
    LB[Load Balancer / Ingress]
    CDN --> LB
    
    subgraph "Backend Services (FastAPI / Kubernetes)"
        API[Core API Service]
        Auth[Auth Service]
        Feed[Feed & Search Service]
    end
    
    LB --> API
    LB --> Auth
    LB --> Feed
    
    %% Caching & DB
    Redis[(Redis Cache)]
    Postgres[(PostgreSQL)]
    
    API --> Redis
    Feed --> Redis
    Auth --> Postgres
    API --> Postgres
    Feed --> Postgres
    
    %% Message Queue & Workers
    MQ[Celery Message Queue]
    API --> MQ
    
    subgraph "Asynchronous Workers"
        IngestionWorker[News Ingestion Worker]
        AIWorker[AI Summarization Worker]
        MediaWorker[Media Processing Worker]
    end
    
    MQ <--> IngestionWorker
    MQ <--> AIWorker
    MQ <--> MediaWorker
    
    %% External Services
    NewsAPI[NewsAPI.org]
    LLM[OpenAI / Groq API]
    R2[(Cloudflare R2 Storage)]
    
    IngestionWorker --> NewsAPI
    AIWorker --> LLM
    MediaWorker --> R2
    API --> R2
```

---

## 4. AI Processing Pipeline & Data Flow

The heart of the app is the asynchronous summarization pipeline, ensuring the core API is never blocked by LLM inference latency.

1. **Ingestion (Cron Job):** Celery Beat schedules the `IngestionWorker` to poll NewsAPI every 15 minutes.
2. **Raw Storage:** Raw articles are stored in PostgreSQL with status `pending_processing`.
3. **Extraction & Summarization:**
   * `AIWorker` picks up the task from Celery.
   * Leverages LangChain to scrape the full article text from the source URL.
   * Transmits the text to an LLM (e.g., Groq for ultra-low latency inference) with a strict prompt: *"Extract a short, punchy headline. Summarize this article in exactly 60 words."*
4. **Storage & Invalidation:**
   * Parsed 60-word summary, headline, and extracted thumbnail are saved to PostgreSQL with a `published` status.
   * `AIWorker` actively invalidates the Redis cache for affected category feeds.

**Citizen Media Upload Flow:**
1. Client requests a pre-signed URL from FastAPI.
2. FastAPI generates a secure URL to R2.
3. Client uploads directly to R2.
4. Client submits post details (with media URL) to FastAPI.
5. Media content is validated by the `MediaWorker`.

---

## 5. Database Schema Design (PostgreSQL)

*Simplified logical schema highlighting key relations:*

*   **Users**
    *   `id` (UUID, PK)
    *   `google_id` (String, Unique) - For OAuth
    *   `email` (String, Unique)
    *   `username` (String, Unique) - e.g. @truthseeker21
    *   `avatar_url` (String)
    *   `created_at` (Timestamp)
*   **Articles (Platform News & Citizen Posts)**
    *   `id` (UUID, PK)
    *   `source_name` (String) - e.g., "TechCrunch" or "Citizen User"
    *   `author_id` (UUID, FK -> Users, Nullable for external news)
    *   `original_url` (String) - In-app webview link target
    *   `headline` (String)
    *   `summary` (Text) - Max ~60 words
    *   `category` (String)
    *   `thumbnail_url` (String)
    *   `status` (Enum: pending, published, rejected)
    *   `is_anonymous` (Boolean) - For Citizen posts
    *   `published_at` (Timestamp)
*   **MediaAssets (Citizen Journalism)**
    *   `id` (UUID, PK)
    *   `article_id` (UUID, FK -> Articles)
    *   `media_type` (Enum: image, video)
    *   `url` (String)
*   **UserInteractions**
    *   `id` (UUID, PK)
    *   `user_id` (UUID, FK)
    *   `article_id` (UUID, FK)
    *   `action_type` (Enum: bookmark, share, upvote)

---

## 6. API Design (FastAPI REST)

**Authentication:**
*   `POST /auth/google` -> Exchanges Google OAuth token, returns application JWT (`access_token`).
*   `POST /auth/username` -> Validates and sets a custom username post-login.

**Feed & Consumption:**
*   `GET /feed?category={cat}&cursor={cursor}` -> Heavily cached, returns paginated 60-word cards using cursor-based pagination.
*   `GET /articles/{id}` -> Fetch full details (rarely used as the app relies on in-app webviews for full articles).

**Citizen Journalism:**
*   `POST /upload/presigned-url` -> Returns R2 presigned URL for direct device-to-cloud media upload safely (bypasses backend bottleneck).
*   `POST /posts` -> Submits citizen post (text, proof link, media references).

**User Dashboard:**
*   `GET /users/me` -> Profile information.
*   `GET /users/me/posts` -> User's submitted news.
*   `GET /users/me/bookmarks` -> Saved/Bookmarked articles.

---

## 7. Scaling & Performance Strategy

To ensure `< 300ms` API latency and support a million-user scale:

1. **Read-Heavy Optimization:** News apps have a massive read-to-write ratio (99:1).
    *   The `/feed` endpoint responses are pre-computed, grouped by category, and stored as JSON strings in **Redis**.
    *   PostgreSQL uses **Read Replicas**. The Core API routes all heavy `GET` requests to replicas and `POST/PUT/DELETE` to the Primary master instance.
2. **Infinite Scroll Efficiency:** Ensure `GET /feed` uses **Cursor-based pagination** (e.g., relying on the `published_at` timestamp or a sequential ID) instead of `OFFSET`/`LIMIT` pagination, which heavily degrades performance on large tables.
3. **Resilience:** If NewsAPI or the LLM goes down temporarily, the Feed API seamlessly continues serving cached database content without user interruption.

---

## 8. Security Architecture

*   **Authentication:** Google OAuth2 for identity verification. Decentralized **JWT (JSON Web Tokens)** for API authorization, using short lifetimes (15 mins) and refresh tokens stored in secure, HTTP-only cookies on web, or encrypted Secure Enclave storage on Mobile.
*   **Secrets Management:** AWS Secrets Manager or HashiCorp Vault. No API keys or credentials exist in the Git repository.
*   **Rate Limiting:** A Redis-backed rate limiter is applied per IP/User to prevent abuse of the feed and API endpoints (e.g. 100 req/min for feed, 10 req/min for AI tasks).
*   **Input Validation & Parameter Scrubbing:** Pydantic models strictly enforce the shape and type of all incoming JSON payloads, automatically rejecting injection attempts and malformed requests.
*   **Secure File Uploads:** Pre-signed URLs ensure that users cannot execute arbitrary code on backend servers by bypassing the EC2/EKS instances completely and relying on the cloud provider's secure storage gateway.

---

## 9. DevOps, CI/CD, and Observability Workflow

**Containerization:** Everything (FastAPI core, Celery Workers, Redis, DB in local dev) is orchestrated via Docker & `docker-compose.yml`. Production deployments use optimized multi-stage Python `Dockerfile`s.

**CI/CD Pipeline (GitHub Actions):**
1.  **Test Stage:** Triggered on PRs. Runs linting (Ruff), formatters (Black/Prettier), and unit tests (Pytest).
2.  **Build Stage:** Upon merge to `main`, Docker images are built, tagged logically, and pushed to Amazon ECR (Elastic Container Registry).
3.  **Deployment Stage:** AWS EKS (Elastic Kubernetes Service) detects image updates and executes a zero-downtime rolling update across the pod clusters. Database schema migrations run automatically via Alembic as an init-container before the API pods spin up.

**Monitoring & Observability (Production Ready):**
*   **Sentry:** Traps and groups unhandled exceptions across the FastAPI backend and async Celery tasks.
*   **Prometheus:** Scrapes system health metrics such as request latency distributions, memory usage, CPU load, and Celery queue length.
*   **Grafana:** Provides visual dashboards for real-time traffic monitoring and proactive scaling decisions.
*   **AWS CloudWatch / ELK Stack:** Centralized log aggregation.
