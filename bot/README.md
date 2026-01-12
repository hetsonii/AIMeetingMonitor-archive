# Discord Voice Bot - Production-Grade Meeting Recorder

A production-ready Discord bot backend service for recording voice channel audio with real-time analytics, built with clean architecture principles and 93%+ test coverage.

## 🚀 Quick Start

```bash
# Clone and install
git clone <repository-url>
cd discord-voice-bot
npm install

# Configure
cp .env.example .env
# Edit .env with your DISCORD_BOT_TOKEN

# Run
npm run dev

# Access API documentation
open http://localhost:3000/api-docs
```

## 📋 Documentation Index

### Getting Started
- **[Installation Guide](docs/INSTALLATION.md)** - Complete setup instructions

### Using the Bot
- **[API Reference](docs/API.md)** - Complete API documentation
- **[Use Cases](docs/USE_CASES.md)** - Common scenarios and workflows

### Architecture & Development
- **[Architecture Overview](docs/ARCHITECTURE.md)** - System design and patterns
- **[Project Structure](docs/PROJECT_STRUCTURE.md)** - File organization and responsibilities

## ✨ Key Features

- **Voice Channel Management**: Join/leave Discord voice channels via REST API
- **Audio Recording**: MP3 recordings with separate or combined output modes
- **Real-time Analytics**: Speaking time tracking and AI-generated insights
- **Session Management**: List, view, download, and delete recordings
- **Production-Ready**: Docker support, structured logging, health checks

## 🏗️ Architecture Highlights

- **SOLID Principles**: Clean architecture with low coupling (LCOM = 0.0)
- **Test Coverage**: 93.52% with 128 tests
- **MVC Pattern**: Clear separation of concerns
- **RESTful API**: OpenAPI/Swagger documentation

## 📊 Project Metrics

```
Test Coverage:    93.52%
Total Tests:      128
Cyclomatic Complexity: 3.2 avg
LCOM Score:       0.0 (perfect cohesion)
```

## 🔗 Quick Links

| Resource | Link |
|----------|------|
| API Documentation | http://localhost:3000/api-docs |
| Health Check | http://localhost:3000/api/health |
| Discord Dev Portal | https://discord.com/developers/applications |


## 🎯 Common Operations

### Join Voice Channel
```bash
curl -X POST http://localhost:3000/api/voice/join \
  -H "Content-Type: application/json" \
  -d '{"guildId": "123...", "channelId": "456..."}'
```

### Start Recording
```bash
curl -X POST http://localhost:3000/api/audio/start \
  -H "Content-Type: application/json" \
  -d '{"guildId": "123...", "saveSeparateUsers": true}'
```

### Get Analytics
```bash
curl http://localhost:3000/api/audio/sessions/{sessionId}/analytics
```

See [Use Cases](docs/USE_CASES.md) for detailed examples.
