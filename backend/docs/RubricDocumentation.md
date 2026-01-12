# Rubric: Documentation

Contains the dependencies, installation of libs/build/deployment and usage docs.

## Prerequisites

- Python 3.10+
- PostgreSQL 14+
- Google OAuth credentials (for email functionality)

## Google OAuth Setup (Email)

Email functionality uses gmail api and requires Google OAuth credentials.
Mails will be sent as the user which has logged in after executing Step 5.

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project and enable Gmail API
3. Create OAuth 2.0 credentials (Desktop application)
4. Download as `credentials.json` and place in backend directory
5. Execute `python3 -m app.scheduler.mail` to generate `token.json`

## Environment Variables

```bash
export DATABASE_URL="postgresql+psycopg2://postgres:mypassword@localhost:5432/amm" # database URL
export GOOGLE_TOKEN_FILE="token.json" # token.json for gmail account
export WEBHOST='http://localhost:5000' # set the url where the server is running
export BOT_URL='http://localhost:3000' # set the url where bot is running
export SERVICE_TOKEN='unique-token' # this token must be the same as the one in dataProcessing, it is used by the dataProcessing to write_back analysis to db
# development variables
export CORS_ALLOW_ORIGINS: ${CORS_ALLOW_ORIGINS:-http://localhost:5111,http://localhost:5173} # used for allowing frontend to communicate with backend in dev environment
```

## Without Docker

## Quick Start

```bash
# 1. Clone and navigate to backend
cd backend

# 2. Create virtual environment
python3 -m venv env
source env/bin/activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Set up database, assuming postgres user
psql -U postgres -c "CREATE DATABASE amm;"
psql -U postgres -d amm -f db.sql
```


## Running the Server

### Development Mode

```bash
./run.sh --debug
```

Runs Flask's development server with hot reloading.

### Production Mode

```bash
./run.sh
```

Runs Gunicorn with 8 workers and 2 threads per worker (default).

### Available Options

```bash
./run.sh [OPTIONS]

Options:
  --debug              Run Flask development server instead of Gunicorn
  --workers N          Number of Gunicorn workers (default: 8)
  --threads N          Number of threads per worker (default: 2)
  --bind ADDR          Bind address (default: 0.0.0.0:5000)
  --scheduler-log FILE Scheduler log file (default: scheduler.log)
  --web-log FILE       Web server log file (default: web.log)
  --help               Show help message
```

### Examples

```bash
# Production with custom workers
./run.sh --workers 4 --threads 4

# Development on custom port
./run.sh --debug --bind 127.0.0.1:8000

# Custom log locations
./run.sh --scheduler-log /var/log/amm/scheduler.log --web-log /var/log/amm/web.log
```

## With Docker

Add required environment variables described above to .env (copy from .env.example)

Create logs folder
```
mkdir logs
```

Build docker with UID_GID as host user
```
UID_GID="$(id -u):$(id -g)" docker compose build
```

Run docker-compose
```
docker compose up
```

## Project Structure

```
backend/
├── app/
│   ├── models/       # SQLAlchemy ORM models
│   ├── routes/       # API endpoints
│   ├── services/     # Business logic
│   ├── helpers/      # Utility functions
│   ├── validators/   # Input validation
│   ├── errors/       # Error definitions
│   ├── scheduler/    # Background tasks
│   └── templates/    # Email templates
├── tests/            # Test suite
├── db.sql            # Database schema
├── requirements.txt  # Python dependencies
└── run.sh            # Startup script
```

## Running Tests

```bash
# Install test dependencies
pip install -r test-requirements.txt

# Run all tests
pytest

# Run with coverage
pytest --cov=app --cov-report=html
```

The current coverage is 79% statement coverage.


## Logs

By default, logs are written to:
- `scheduler.log` - Background task scheduler
- `web.log` - Web server (Gunicorn/Flask)

## Stopping the Server

Press `Ctrl+C` to gracefully shutdown both the scheduler and web server.