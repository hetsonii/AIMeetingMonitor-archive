# Installation Guide

Complete setup instructions for the Discord Voice Bot.

## Prerequisites

### Required Software

1. **Node.js** >= 18.0.0 - [Download](https://nodejs.org/)
2. **npm** >= 9.0.0 (comes with Node.js)
3. **Discord Bot Token** - [Create Application](https://discord.com/developers/applications)

### Optional Software

4. **Docker & Docker Compose** - [Install Docker](https://docs.docker.com/get-docker/)
5. **Git** - [Download](https://git-scm.com/)

## Installation Steps

### Step 1: Clone Repository

```bash
git clone <repository-url>
cd discord-voice-bot
```

### Step 2: Install Dependencies

```bash
npm install
```

This installs all runtime and development dependencies:
- Express, Discord.js, FFmpeg
- Testing frameworks (Jest, Supertest)
- Logging and security packages

### Step 3: Create Required Directories

**Windows (PowerShell):**
```powershell
New-Item -ItemType Directory -Force -Path logs, recordings
```

**Linux/Mac:**
```bash
mkdir -p logs recordings
chmod -R 755 logs recordings
```

### Step 4: Configure Environment

```bash
# Copy environment template
cp .env.example .env
```

Edit `.env` with your settings:

```env
# Environment (development, production, test)
NODE_ENV=development

# Server Port
PORT=3000

# Discord Bot Token (REQUIRED)
DISCORD_BOT_TOKEN=your_discord_bot_token_here

# CORS Configuration
CORS_ORIGIN=*

# Logging Level (error, warn, info, http, debug)
LOG_LEVEL=info
```

See [Configuration Guide](CONFIGURATION.md) for all options.

### Step 5: Create Discord Bot

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Click "New Application"
3. Give it a name (e.g., "Voice Recorder Bot")
4. Navigate to "Bot" section
5. Click "Add Bot"
6. Copy the bot token (use "Reset Token" if needed)
7. Paste token into `.env` as `DISCORD_BOT_TOKEN`

**Bot Settings:**
- Enable "Message Content Intent" (if needed)
- Enable "Server Members Intent" (if needed)

### Step 6: Invite Bot to Discord Server

1. In Developer Portal, go to OAuth2 → URL Generator
2. Select scopes:
   - `bot`
3. Select bot permissions:
   - View Channels
   - Connect
   - Speak
4. Copy generated URL
5. Open URL in browser
6. Select server to add bot
7. Authorize

### Step 7: Verify Installation

```bash
# Start development server
npm run dev

# Should see:
# [INFO] Bot logged in as YourBot#1234
# [INFO] Server running on port 3000
```

In another terminal:

```bash
# Check health endpoint
curl http://localhost:3000/api/health

# Expected response:
{
  "status": "healthy",
  "timestamp": "2025-12-05T17:00:00.000Z",
  "uptime": 10.5,
  "bot": {
    "ready": true,
    "username": "YourBot",
    "tag": "YourBot#1234",
    "guilds": 1
  }
}
```

## Verification Checklist

- [ ] Node.js 18+ installed (`node --version`)
- [ ] npm 9+ installed (`npm --version`)
- [ ] Dependencies installed (`node_modules/` exists)
- [ ] `.env` file created with valid token
- [ ] `logs/` and `recordings/` directories exist
- [ ] Bot shows as online in Discord server
- [ ] Health endpoint returns 200 OK
- [ ] API docs accessible at http://localhost:3000/api-docs

## Common Installation Issues

### Issue: npm install fails

**Solution:**
```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Issue: Bot token invalid

**Symptoms**: "An invalid token was provided"

**Solution:**
- Verify token in Discord Developer Portal
- Ensure no extra spaces in `.env`
- Regenerate token if needed
- Check token starts with correct prefix

### Issue: Permission errors on Windows

**Solution:**
```powershell
# Run PowerShell as Administrator
# Then create directories
New-Item -ItemType Directory -Force -Path logs, recordings
```

### Issue: FFmpeg not found (Docker only)

**Solution:**
- FFmpeg is included in Docker image
- For local development, install FFmpeg:
  - **Mac**: `brew install ffmpeg`
  - **Ubuntu**: `apt-get install ffmpeg`
  - **Windows**: Download from [ffmpeg.org](https://ffmpeg.org/download.html)

## Next Steps

- **Learn the API**: See [API Reference](API.md)
- **Try Examples**: See [Use Cases](USE_CASES.md)

## System Requirements

### Minimum

- **CPU**: 2 cores
- **RAM**: 2GB
- **Disk**: 5GB (for recordings)
- **Network**: Stable internet connection

### Recommended

- **CPU**: 4 cores
- **RAM**: 4GB
- **Disk**: 20GB+ (recordings grow large)
- **Network**: Low latency to Discord servers

## Development Tools (Optional)

```bash
# Install globally for convenience
npm install -g nodemon
npm install -g eslint

# Use project-local versions
npm run dev    # Uses local nodemon
npm run lint   # Uses local eslint
```