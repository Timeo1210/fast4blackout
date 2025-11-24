FROM python:3.12-slim

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE 1
ENV PYTHONUNBUFFERED 1

# Set the working directory in the container
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    # Required for some python packages that might compile from source
    build-essential \
    # Required for opencv-python-headless (a dependency of deepface)
    libgl1-mesa-glx \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Install poetry
RUN pip install poetry

# Copy the dependency files
COPY pyproject.toml poetry.lock* ./

# Install dependencies using poetry
# --no-root: Don't install the project itself, only dependencies
# --no-dev: Don't install development dependencies
RUN poetry install --no-root --no-dev

# Copy the application code
COPY . .

# Expose the port the app runs on
EXPOSE 4004

# Command to run the application
# Use uvicorn to run the FastAPI application
# The host is set to 0.0.0.0 to be accessible from outside the container
CMD ["poetry", "run", "uvicorn", "app.server:app", "--host", "0.0.0.0", "--port", "4004"]
