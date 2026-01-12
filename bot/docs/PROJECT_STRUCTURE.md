# Project Structure

Detailed explanation of the project's file organization and responsibilities.

## Directory Tree

```
discord-voice-bot/
├── src/                     # Source code
│   ├── config/             # Configuration management
│   ├── controllers/        # HTTP request handlers
│   ├── services/           # Business logic
│   ├── middleware/         # Express middleware
│   ├── routes/             # API routes
│   ├── validators/         # Request validation
│   ├── utils/              # Utility functions
│   └── app.js              # Express app setup
│
├── tests/                   # Test suite
│   ├── unit/               # Unit tests
│   ├── integration/        # Integration tests
│   ├── mocks/              # Test mocks
│   └── setup.js            # Test configuration
│
├── recordings/              # Audio storage (generated)
├── logs/                    # Application logs (generated)
├── coverage/                # Test coverage reports (generated)
├── node_modules/            # Dependencies (generated)
│
├── docs/                    # Documentation
│   ├── INSTALLATION.md
│   ├── ARCHITECTURE.md
│   ├── API.md
│   └── ...
│
├── .env                     # Environment variables
├── .env.example            # Environment template
├── .gitignore              # Git ignore rules
├── .eslintrc.js            # ESLint configuration
├── docker-compose.yml      # Docker Compose config
├── Dockerfile              # Docker build instructions
├── jest.config.js          # Jest test config
├── package.json            # Dependencies & scripts
├── server.js               # Application entry point
└── README.md               # Master documentation
```

## Source Code (`src/`)

### Configuration Layer (`src/config/`)

#### `config/index.js`
**Purpose:** Central configuration management with validation

**Exports:**
```javascript
module.exports = {
  env: 'development',
  port: 3000,
  discord: {
    token: 'your_bot_token'
  },
  cors: {
    origin: '*'
  },
  logging: {
    level: 'info'
  }
}
```

**Responsibilities:**
- Load environment variables
- Validate required configuration
- Provide defaults
- Export typed configuration object

---

#### `config/swagger.config.js`
**Purpose:** OpenAPI/Swagger specification

**Contents:**
- API metadata (title, version, description)
- Server URLs
- Endpoint definitions
- Request/response schemas
- Error codes

**Used by:** Swagger UI middleware

---

### Controller Layer (`src/controllers/`)

Controllers handle HTTP requests and responses. They don't contain business logic.

#### `controllers/health.controller.js`
**Purpose:** Health check endpoint

**Methods:**
- `checkHealth()`: Returns bot status, uptime, and readiness

**Dependencies:**
- Discord service

**Response:**
```javascript
{
  status: 'healthy',
  uptime: 10.5,
  bot: { ready: true, guilds: 5 }
}
```

---

#### `controllers/voice.controller.js`
**Purpose:** Voice channel operations

**Methods:**
- `joinChannel(req, res)`: Join voice channel
- `leaveChannel(req, res)`: Leave voice channel
- `listConnections(req, res)`: List active connections

**Dependencies:**
- Voice service
- Discord service

**Validation:** Uses voice validator schemas

---

#### `controllers/audio.controller.js`
**Purpose:** Audio recording operations

**Methods:**
- `startRecording(req, res)`: Start recording session
- `stopRecording(req, res)`: Stop and finalize recording
- `getRecordingStatus(req, res)`: Check if recording active
- `listRecordings(req, res)`: List active recordings
- `listSessions(req, res)`: List all sessions
- `getSession(req, res)`: Get session details
- `getAnalytics(req, res)`: Get session analytics
- `downloadCombinedRecording(req, res)`: Download combined MP3
- `downloadUserRecording(req, res)`: Download user MP3
- `deleteSession(req, res)`: Delete session

**Dependencies:**
- Audio service
- Analytics service
- Session manager service

---

### Service Layer (`src/services/`)

Services contain business logic and data operations.

#### `services/discord.service.js`
**Purpose:** Discord client lifecycle management

**Responsibilities:**
- Initialize Discord.js client
- Handle bot login
- Manage client ready state
- Provide client access to other services

**Key Properties:**
- `client`: Discord.js Client instance
- `isReady`: Boolean flag

**Methods:**
- `initialize()`: Set up and login
- `getClient()`: Get client instance
- `isClientReady()`: Check ready state

**Design:** Singleton pattern

---

#### `services/voice.service.js`
**Purpose:** Voice channel connection management

**Responsibilities:**
- Join voice channels
- Leave voice channels
- Track active connections
- Validate permissions

**Key Properties:**
- `connections`: Map of guild ID → connection info

**Methods:**
- `joinChannel(guildId, channelId)`: Create voice connection
- `leaveChannel(guildId)`: Destroy voice connection
- `getConnection(guildId)`: Get connection details
- `getAllConnections()`: List all connections

**Dependencies:**
- Discord service
- @discordjs/voice package

---

#### `services/audio.service.js`
**Purpose:** Audio recording orchestration

**Responsibilities:**
- Start/stop recordings
- Manage recording sessions
- Coordinate user audio streams
- Track speaking time

**Key Properties:**
- `recordings`: Map of guild ID → recording data

**Methods:**
- `startRecording(guildId, options)`: Initialize recording
- `stopRecording(guildId)`: Finalize recording
- `getRecordingStatus(guildId)`: Check status
- `getAllRecordings()`: List active recordings

**Dependencies:**
- Voice service
- Audio processor service
- Analytics service
- Session manager service

**Recording Flow:**
1. Create session directory
2. Listen for user speaking events
3. Pipe audio to FFmpeg via audio processor
4. Track speaking time
5. Generate analytics on stop

---

#### `services/audio-processor.service.js`
**Purpose:** FFmpeg audio processing pipeline

**Responsibilities:**
- Spawn FFmpeg processes
- Create audio encoders/decoders
- Pipe Opus streams to MP3
- Handle process lifecycle

**Methods:**
- `createUserRecorder(userId, username, sessionDir)`: Start user recording
- `createCombinedRecorder(sessionDir)`: Start combined recording
- `stopRecorder(process)`: Clean shutdown

**Audio Pipeline:**
```
Discord Opus Stream → OpusDecoder → PCM → FFmpeg → MP3
```

**FFmpeg Options:**
- Format: MP3
- Codec: libmp3lame
- Bitrate: 128k
- Sample Rate: 48000 Hz
- Channels: 2 (stereo)

---

#### `services/analytics.service.js`
**Purpose:** Recording analytics and insights

**Responsibilities:**
- Calculate speaking time per user
- Generate participation metrics
- Produce AI-generated insights
- Format analytics reports

**Methods:**
- `generateAnalytics(sessionId)`: Complete analytics
- `calculateAggregateStats(userStats, totalDuration)`: Aggregate metrics
- `generateInsights(userAnalytics, aggregateStats)`: AI insights
- `rankUsers(userAnalytics)`: Rank by speaking time

**Metrics Calculated:**
- Speaking time per user
- Speaking percentage
- Participation score (High/Medium/Low)
- Speaking coverage
- Average speaking time

**Insight Types:**
- Top speaker
- Low participation
- Dominance warning
- Balanced participation
- High/low activity

---

#### `services/session-manager.service.js`
**Purpose:** File system and session management

**Responsibilities:**
- Create/delete session directories
- Read/write session metadata
- List sessions and files
- Calculate file sizes

**Methods:**
- `createSessionDirectory(guildName)`: Create unique session folder
- `saveSessionInfo(sessionDir, data)`: Write session metadata
- `listSessions()`: Get all sessions
- `getSession(sessionId)`: Get session details
- `deleteSession(sessionId)`: Remove session
- `getSessionPath(sessionId)`: Get directory path

**File Structure:**
```
recordings/
└── {SessionID}/
    ├── session_info.json       # Metadata
    ├── analytics.json          # Analytics data
    ├── combined_recording.mp3  # Combined audio (optional)
    └── {userId}_{username}/
        └── {username}_recording.mp3
```

---

### Middleware Layer (`src/middleware/`)

#### `middleware/error.middleware.js`
**Purpose:** Centralized error handling

**Responsibilities:**
- Catch all errors
- Format error responses
- Log errors
- Prevent server crashes

**Error Response:**
```javascript
{
  success: false,
  error: 'Error message',
  statusCode: 400
}
```

---

#### `middleware/async.middleware.js`
**Purpose:** Async error wrapper

**Usage:**
```javascript
router.get('/endpoint', asyncHandler(async (req, res) => {
  // Errors automatically caught
}));
```

**Benefit:** Eliminates try-catch boilerplate

---

#### `middleware/validator.middleware.js`
**Purpose:** Request validation wrapper

**Usage:**
```javascript
router.post('/endpoint', 
  validate(voiceValidator.joinChannel),
  controller.method
);
```

**Validation:**
- Uses Joi schemas
- Returns 422 on validation error
- Validates body, params, query

---

### Route Layer (`src/routes/`)

#### `routes/index.js`
**Purpose:** Route aggregation

**Mounts:**
- `/health` → health.routes.js
- `/voice` → voice.routes.js
- `/audio` → audio.routes.js

---

#### `routes/health.routes.js`
**Endpoints:**
- `GET /` → checkHealth

---

#### `routes/voice.routes.js`
**Endpoints:**
- `POST /join` → joinChannel (validated)
- `POST /leave` → leaveChannel (validated)
- `GET /connections` → listConnections

---

#### `routes/audio.routes.js`
**Endpoints:** (11 total)
- `POST /start` → startRecording
- `POST /stop` → stopRecording
- `GET /status/:guildId` → getRecordingStatus
- `GET /recordings` → listRecordings
- `GET /sessions` → listSessions
- `GET /sessions/:sessionId` → getSession
- `GET /sessions/:sessionId/analytics` → getAnalytics
- `GET /sessions/:sessionId/download` → downloadCombinedRecording
- `GET /sessions/:sessionId/users/:userDir/files/:fileName` → downloadUserRecording
- `DELETE /sessions/:sessionId` → deleteSession

---

### Validator Layer (`src/validators/`)

#### `validators/voice.validator.js`
**Schemas:**
- `joinChannel`: Validates guildId, channelId (17-19 digits)
- `leaveChannel`: Validates guildId

---

#### `validators/audio.validator.js`
**Schemas:**
- `startRecording`: Validates guildId, saveSeparateUsers
- `stopRecording`: Validates guildId

---

### Utility Layer (`src/utils/`)

#### `utils/logger.js`
**Purpose:** Winston logging configuration

**Features:**
- Console logging (development)
- File logging with rotation
- Daily log files
- Error log file
- Exception logging
- Colorized console output

**Log Levels:** error, warn, info, http, debug

---

#### `utils/errors.js`
**Purpose:** Custom error classes

**Note:** Currently unused, plain Error objects used instead

---

### Application Setup (`src/app.js`)

**Purpose:** Express application configuration

**Setup:**
1. Initialize middleware (helmet, cors, compression, rate limiting)
2. Body parsing (JSON, URL-encoded)
3. Mount routes
4. Swagger UI
5. Error handling
6. 404 handler

**Exports:** Express app instance

---

## Tests (`tests/`)

### Unit Tests (`tests/unit/`)
- Test individual functions in isolation
- Mock external dependencies
- 60+ tests

**Files:**
- `analytics.service.test.js`: Analytics calculations
- `audio.controller.test.js`: Controller logic
- `config.test.js`: Configuration validation
- `middleware.test.js`: Middleware behavior
- `session-manager.service.test.js`: File operations
- `validators.test.js`: Schema validation

---

### Integration Tests (`tests/integration/`)
- Test API endpoints end-to-end
- Mock Discord client
- 60+ tests

**Files:**
- `audio.api.test.js`: Audio endpoints
- `voice.api.test.js`: Voice endpoints
- `health.test.js`: Health check
- `e2e.test.js`: Full workflows
- `edge-cases.test.js`: Error scenarios

---

### Mocks (`tests/mocks/`)
- `discord.mock.js`: Mock Discord.js client

---

## Configuration Files

### `.env`
Environment variables (not committed)

### `.env.example`
Environment template with documentation

### `.eslintrc.js`
ESLint rules and configuration

### `jest.config.js`
Jest test runner configuration

### `docker-compose.yml`
Docker Compose service definition

### `Dockerfile`
Multi-stage Docker build

---

## Generated Directories

### `recordings/`
Audio recordings organized by session

### `logs/`
Winston log files with daily rotation

### `coverage/`
Jest test coverage reports (HTML, JSON, LCOV)

### `node_modules/`
npm packages

---

## File Naming Conventions

- **Services:** `{name}.service.js`
- **Controllers:** `{name}.controller.js`
- **Routes:** `{name}.routes.js`
- **Validators:** `{name}.validator.js`
- **Middleware:** `{name}.middleware.js`
- **Tests:** `{name}.test.js`

---

## Import Patterns

### Relative Imports
```javascript
// Within same layer
const helper = require('./helper');

// Cross-layer
const service = require('../services/audio.service');
```

### Singleton Services
```javascript
// Services export singleton instances
module.exports = new AudioService();
```

### Controllers
```javascript
// Controllers export singleton instances
module.exports = new AudioController();
```

---

## Dependency Graph

```
server.js
    ↓
  app.js
    ↓
  routes/
    ↓
controllers/
    ↓
 services/
    ↓
Discord.js / FFmpeg / File System
```