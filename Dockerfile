# ============================================================================
#  BrainAware — Multi-stage Dockerfile
#  Stage 1: Build the React frontend
#  Stage 2: Python runtime (FastAPI + PyTorch) serving both API and static UI
# ============================================================================

# ── Stage 1: Frontend build ──────────────────────────────────────────────────
FROM node:20-alpine AS frontend-build

WORKDIR /app/frontend

COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci || npm install

COPY frontend/ ./
RUN npm run build

# ── Stage 2: Python backend + built frontend ────────────────────────────────
FROM python:3.11-slim AS runtime

# System deps for scipy / numpy / torch (BLAS, etc.)
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        build-essential \
        libgomp1 && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies first (layer cache)
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy application source
COPY scripts/        ./scripts/
COPY models/         ./models/
COPY processed_data/ ./processed_data/
COPY local_db/       ./local_db/
COPY evaluate_model.py ./

# Copy built frontend from stage 1
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

# Expose ports:  7860 = FastAPI backend
EXPOSE 7860

# The app needs GROQ_API_KEY at runtime.
# Pass it via:  docker run --env-file .env ...
#          or:  docker run -e GROQ_API_KEY=gsk_... ...

# Bind to 0.0.0.0 so the container is reachable from the host
ENV HOST=0.0.0.0

CMD ["python", "-m", "scripts.run_app"]
