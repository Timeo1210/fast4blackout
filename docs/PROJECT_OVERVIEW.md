# Fast4Blackout - Project Overview

## What is Fast4Blackout?

Fast4Blackout is a facial recognition application designed to help attendees of "Blackout" events (parties/events) easily find and download photos of themselves from event photo albums.

## The Problem It Solves

After attending events, photos are typically uploaded to Facebook albums containing hundreds or thousands of images. Finding photos of yourself manually is time-consuming and tedious. Fast4Blackout automates this process by using AI-powered facial recognition to instantly identify and display all photos where a specific person appears.

## How It Works

### 1. Album Ingestion
The system scrapes photo albums from Facebook using authenticated browser sessions. Images are collected, stored, and processed for facial recognition.

### 2. Face Detection & Vectorization
Each photo is analyzed using DeepFace (a deep learning facial recognition library). The system:
- Detects all faces in each image
- Extracts facial area coordinates (for highlighting)
- Generates a numerical "face vector" (embedding) that uniquely represents each face

### 3. User Onboarding
New users upload a photo of themselves. The system:
- Extracts their face vector from the uploaded photo
- Stores this as their "face centroid" (reference point for matching)
- Immediately searches all albums for matching faces

### 4. Face Matching
Using vector similarity search (cosine distance), the system compares the user's face vector against all detected faces in the database. Photos with faces below a configurable distance threshold are considered matches.

### 5. Photo Gallery
Users can:
- Browse albums and see their matched photos highlighted
- Toggle between "My photos" (AI-filtered) and "All photos"
- Download or share selected photos
- Improve AI accuracy by confirming/rejecting matches (training feedback)

## Architecture Overview

```
                                    +------------------+
                                    |   Facebook       |
                                    |   Photo Albums   |
                                    +--------+---------+
                                             |
                                    (Selenium scraping)
                                             |
                                             v
+------------------+              +----------+-----------+
|    Frontend      |   REST API  |       Backend        |
|   (React SPA)    +<----------->+      (FastAPI)       |
|                  |             |                      |
| - Album browsing |             | - Face processing    |
| - Photo gallery  |             | - Vector matching    |
| - User auth      |             | - Album management   |
+--------+---------+             +----------+-----------+
         |                                  |
         |                                  |
         v                                  v
+--------+---------+              +---------+----------+
|    Supabase      |              |   MinIO / S3       |
|   (PostgreSQL)   |              |  (Image Storage)   |
|                  |              |                    |
| - User data      |              | - Original images  |
| - Face vectors   |              | - Presigned URLs   |
| - Album metadata |              |                    |
+------------------+              +--------------------+
```

## Key Features

- **Facial Recognition**: AI-powered face detection and matching using DeepFace
- **Privacy-Focused**: User photos for onboarding are processed but not permanently stored
- **Self-Improving**: Users can provide feedback to improve matching accuracy
- **Mobile-Friendly**: Responsive design with native share functionality on mobile devices
- **Real-time Processing**: Background processing with progress indicators

## Technology Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React, TanStack Router/Query, Tailwind CSS, Vite |
| Backend | FastAPI (Python), DeepFace, TensorFlow |
| Database | Supabase (PostgreSQL with vector extensions) |
| Storage | MinIO/S3 compatible object storage |
| Scraping | Selenium WebDriver, BeautifulSoup |
| Auth | Supabase Auth (Google OAuth supported) |

## Project Structure

```
fast4blackout/
├── apps/
│   ├── backend/          # FastAPI backend service
│   ├── frontend/         # React frontend application
│   └── reverse-proxy/    # Nginx/proxy configuration
├── supabase/             # Database configuration
└── docs/                 # Documentation
```
