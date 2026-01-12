#!/bin/bash
#
# AI Meeting Monitor Backend Launcher
# Runs scheduler and web server in parallel with proper logging
#
# Usage:
#   ./run.sh [OPTIONS]
#
# Options:
#   --debug              Run Flask development server instead of gunicorn
#   --workers N          Number of gunicorn workers (default: 8)
#   --threads N          Number of threads per worker (default: 2)
#   --bind ADDR          Bind address (default: 0.0.0.0:5000)
#   --scheduler-log FILE Scheduler log file (default: scheduler.log)
#   --web-log FILE       Web server log file (default: web.log)
#   --help               Show this help message
#

set -e  # Exit on error

# Default values
DEBUG=0
WORKERS=8
THREADS=2
BIND="0.0.0.0:5000"
SCHEDULER_LOG="scheduler.log"
WEB_LOG="web.log"
export PYTHONUNBUFFERED=1
# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --debug)
            DEBUG=1
            shift
            ;;
        --workers)
            WORKERS="$2"
            shift 2
            ;;
        --threads)
            THREADS="$2"
            shift 2
            ;;
        --bind)
            BIND="$2"
            shift 2
            ;;
        --scheduler-log)
            SCHEDULER_LOG="$2"
            shift 2
            ;;
        --web-log)
            WEB_LOG="$2"
            shift 2
            ;;
        --help)
            sed -n '2,/^$/p' "$0" | sed 's/^# //' | sed 's/^#//'
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            echo "Use --help for usage information"
            exit 1
            ;;
    esac
done

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# PIDs for cleanup
SCHEDULER_PID=""
WEB_PID=""
CLEANUP_DONE=0

# Cleanup function
cleanup() {
    # Prevent double execution
    if [ $CLEANUP_DONE -eq 1 ]; then
        return
    fi
    CLEANUP_DONE=1
    
    echo ""
    echo "Shutting down services..."
    
    if [ -n "$SCHEDULER_PID" ]; then
        echo "   Stopping scheduler (PID: $SCHEDULER_PID)"
        kill -TERM "$SCHEDULER_PID" 2>/dev/null || true
        wait "$SCHEDULER_PID" 2>/dev/null || true
    fi
    
    if [ -n "$WEB_PID" ]; then
        echo "   Stopping web server (PID: $WEB_PID)"
        kill -TERM "$WEB_PID" 2>/dev/null || true
        wait "$WEB_PID" 2>/dev/null || true
    fi
    
    echo "Shutdown complete"
}

# Set up signal handlers
trap cleanup SIGINT SIGTERM EXIT

# Start scheduler
echo "Starting scheduler..."
echo "   Log file: $SCHEDULER_LOG"
PYTHONUNBUFFERED=TRUE python3 -m app.scheduler.scheduler >> "$SCHEDULER_LOG" 2>&1 &
SCHEDULER_PID=$!
echo "   PID: $SCHEDULER_PID"

# Check if scheduler is still running
if ! kill -0 "$SCHEDULER_PID" 2>/dev/null; then
    echo "Scheduler failed to start. Check $SCHEDULER_LOG for errors."
    exit 1
fi

# Start web server
if [ $DEBUG -eq 1 ]; then
    echo "Starting Flask development server (DEBUG MODE)..."
    echo "   Bind: $BIND"
    echo "   Log file: $WEB_LOG"
    
    # Extract host and port from bind address
    HOST="${BIND%:*}"
    PORT="${BIND##*:}"
    
    FLASK_APP='app.web:create_app()' FLASK_ENV=development \
         flask run --host="$HOST" --port="$PORT" >> "$WEB_LOG" 2>&1 &
    WEB_PID=$!
else
    echo "Starting Gunicorn server (PRODUCTION MODE)..."
    echo "   Workers: $WORKERS"
    echo "   Threads: $THREADS"
    echo "   Bind: $BIND"
    echo "   Log file: $WEB_LOG"
    
    gunicorn 'app.web:create_app()' \
        --workers "$WORKERS" \
        --threads "$THREADS" \
        --bind "$BIND" \
        >> "$WEB_LOG" 2>&1 &
    WEB_PID=$!
fi

echo "   PID: $WEB_PID"

while kill -0 "$SCHEDULER_PID" 2>/dev/null && kill -0 "$WEB_PID" 2>/dev/null; do
    sleep 1
done
