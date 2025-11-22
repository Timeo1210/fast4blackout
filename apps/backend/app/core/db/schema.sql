-- Enable pgvector extension for vector data storage
CREATE EXTENSION IF NOT EXISTS vector;

-- Albums Table
CREATE TABLE albums (
    id SERIAL PRIMARY KEY,                     -- Unique identifier for each album
    name VARCHAR(1024) NOT NULL,                -- Name of the album
    album_url TEXT NOT NULL,                   -- URL or file path of the album
    description TEXT,                          -- Optional description of the album
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP -- Timestamp when the album was created
);

-- Images Table
CREATE TABLE images (
    id SERIAL PRIMARY KEY,                     -- Unique identifier for each image
    album_id INT NOT NULL REFERENCES albums(id) ON DELETE CASCADE, -- Album the image belongs to
    image_url TEXT NOT NULL,                   -- URL or file path of the image
    face_count INT DEFAULT 0,                   -- Number of faces contained in the image
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP -- Timestamp when the image was added
);

-- Faces Table
CREATE TABLE faces (
    id SERIAL PRIMARY KEY,                     -- Unique identifier for each face
    face_vector VECTOR(4096) NOT NULL,         -- 128-dimensional vector representing the face
    facial_area JSONB NOT NULL,                -- JSON object representing the facial area
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP -- Timestamp when the face data was added
);

-- Junction Table for Many-to-Many Relationship Between Images and Faces
CREATE TABLE images_faces (
    id SERIAL PRIMARY KEY,                     -- Unique identifier for each relationship
    image_id INT NOT NULL REFERENCES images(id) ON DELETE CASCADE, -- Image in the relationship
    face_id INT NOT NULL REFERENCES faces(id) ON DELETE CASCADE,   -- Face in the relationship
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP -- Timestamp when the relationship was created
);

-- Index for Face Vector to Enable Efficient Similarity Search
-- CREATE INDEX idx_face_vector ON faces USING ivfflat (face_vector);
-- CREATE INDEX face_vector_cosine_idx ON faces USING ivfflat (face_vector vector_cosine_ops);

-- Facebook accounts (one row per login / cookie set)
CREATE TABLE IF NOT EXISTS fb_accounts (
  id uuid PRIMARY KEY default gen_random_uuid(),
  name TEXT NOT NULL,
  cookies_json JSONB NOT NULL,       -- array[ {name, value, domain, path, ...} ]
  enabled BOOLEAN NOT NULL DEFAULT true,
  max_per_hour INTEGER NOT NULL DEFAULT 20,    -- rate limit
  min_gap_seconds INTEGER NOT NULL DEFAULT 120, -- spacing per account
  cooldown_until TIMESTAMPTZ,                  -- set by dispatcher if rate limited / flagged
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Scheduled jobs queue (dispatcher writes here; workers claim & run)
CREATE TABLE IF NOT EXISTS tasks (
  id BIGSERIAL PRIMARY KEY,
  album_id INTEGER NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  account_id UUID REFERENCES fb_accounts(id),
  run_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',       -- queued | running | done | failed
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  leased_until TIMESTAMPTZ,                    -- soft lock avoid any other worker picking it up
  worker_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- indexes for tasks table
CREATE INDEX IF NOT EXISTS idx_tasks_run_at ON tasks(run_at);
CREATE INDEX IF NOT EXISTS idx_tasks_status_run_at ON tasks(status, run_at);
