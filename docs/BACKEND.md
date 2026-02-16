# Fast4Blackout - Backend Documentation

## Overview

The backend is a Python-based REST API service that handles facial recognition processing, album scraping, and data management.

## Technology Stack

| Category | Technology | Purpose |
|----------|------------|---------|
| Framework | FastAPI | High-performance async REST API framework |
| Server | Uvicorn | ASGI server for running FastAPI |
| Database | Supabase (PostgreSQL) | Data persistence with vector similarity support |
| ML/AI | DeepFace + TensorFlow | Facial detection and embedding extraction |
| Scraping | Selenium + BeautifulSoup | Facebook album image extraction |
| Storage | Boto3 (S3/MinIO) | Object storage for images |
| Config | Pydantic Settings | Environment-based configuration |

## Project Structure

```
apps/backend/
├── app/
│   ├── api/                    # API route handlers
│   │   ├── main_router.py      # Main API endpoints
│   │   ├── utils_router.py     # Utility endpoints
│   │   └── health_router.py    # Health check endpoint
│   ├── config/
│   │   ├── env_config.py       # Environment configuration
│   │   └── logging_config.py   # Logging setup
│   ├── core/
│   │   ├── db/                 # Database session management
│   │   ├── dependencies/       # FastAPI dependencies (auth, etc.)
│   │   ├── exceptions/         # Custom exception classes
│   │   └── services/           # Business logic services
│   │       ├── db.py           # Database operations
│   │       ├── face.py         # Face processing with DeepFace
│   │       ├── jobs.py         # Background job orchestration
│   │       ├── minio.py        # S3/MinIO operations
│   │       ├── scrapper.py     # Facebook scraping
│   │       └── refreshner/     # Album refresh task system
│   └── server.py               # FastAPI app factory
├── app.py                      # Application entry point
├── pyproject.toml              # Python dependencies
└── Dockerfile                  # Container configuration
```

## Core Services

### Face Processing (`face.py`)
Handles facial recognition using DeepFace:
- Decodes images and optionally resizes for performance
- Extracts face embeddings (vectors) using configured model
- Returns facial area coordinates for UI highlighting
- Supports async processing via process pooling

### Album Scraping (`scrapper.py`)
Automates Facebook album image extraction:
- Uses Selenium WebDriver with Chrome
- Handles infinite scroll to load all images
- Extracts high-resolution image URLs
- Supports multiple Facebook account cookies for rate limiting

### Job Orchestration (`jobs.py`)
Coordinates complex multi-step operations:
- `update_user_face`: Process user selfie and store face vector
- `add_album`: Scrape new album and insert images
- `process_album_imgs`: Batch process album for face detection
- `update_album_imgs_url`: Refresh expired Facebook image URLs

### Database Operations (`db.py`)
Handles all Supabase interactions:
- Album and image CRUD operations
- Face vector storage and retrieval
- User face centroid management
- Batch operations for performance

## API Endpoints

### Main Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/upload/face` | Upload user face photo for processing |

### Utility Endpoints
Additional admin/utility endpoints for album management and processing.

### Health Check
| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Service health status |

## Face Recognition Pipeline

1. **Image Input**: Receive image as bytes (upload or URL fetch)
2. **Preprocessing**: Optional resize for performance optimization
3. **Detection**: DeepFace detects all faces in image
4. **Embedding**: Generate 128/512-dimensional vector per face
5. **Storage**: Store vectors in PostgreSQL for similarity search
6. **Matching**: Use pgvector cosine distance for face matching

## Configuration

Environment variables managed via Pydantic Settings:
- Database connection (Supabase URL/keys)
- DeepFace model and detector backend selection
- Scraper settings (headless mode, cookies)
- MinIO/S3 credentials
- Logging configuration

## Running the Backend

```bash
# Development
cd apps/backend
uv sync                    # Install dependencies
uv run uvicorn app:app --reload

# Production (Docker)
docker build -t fast4blackout-backend .
docker run -p 8000:8000 fast4blackout-backend
```

## Key Design Decisions

- **Async-first**: Uses FastAPI's async capabilities with thread/process pools for CPU-bound work
- **Configurable ML models**: DeepFace model and detector can be swapped via config
- **Multi-account scraping**: Supports multiple Facebook accounts to avoid rate limits
- **Optimized processing**: Image resizing and batch operations for performance
- **Task queue ready**: Refreshner module provides foundation for background task processing
