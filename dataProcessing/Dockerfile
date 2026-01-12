# Base stage with common dependencies
FROM python:3.11-slim AS base

# Install system dependencies (FFmpeg for audio processing)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create cache directory
RUN mkdir -p cache

# ============================================
# Test stage - prepared for running tests
# ============================================
FROM base AS test

# Set environment for testing (not actual data)
ENV PYTHONPATH=/app
ENV GEMINI_API_KEY=test-key
ENV BOT_API_URL=http://test-bot
ENV BACKEND_API_URL=http://test-backend
ENV SERVICE_TOKEN=test-token
ENV CACHE_DIR=/app/cache

# Default command runs tests
CMD ["python", "-m", "pytest", "tests/", "-v", \
     "--cov=modules", \
     "--cov=utils", \
     "--cov-report=term", \
     "--cov-report=html:coverage", \
     "--cov-report=xml:coverage.xml", \
     "--cov-fail-under=75", \
     "--tb=short"]

# ============================================
# Production stage - final runtime image
# ============================================
FROM base AS production

# Create non-root user for security
RUN useradd -m -u 1000 appuser && \
    chown -R appuser:appuser /app
USER appuser

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD python -c "import requests; requests.get('http://localhost:8000/', timeout=5)"

# Run the application
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]