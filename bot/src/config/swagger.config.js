const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'Discord Voice Bot API',
    version: '1.0.0',
    description: 'Production-grade API for managing Discord voice channel connections',
    contact: {
      name: 'API Support',
    },
  },
  servers: [
    {
      url: '/api',
      description: 'API Base Path',
    },
  ],
  tags: [
    {
      name: 'Health',
      description: 'Health check endpoints',
    },
    {
      name: 'Voice',
      description: 'Voice channel management',
    },
    {
      name: 'Audio',
      description: 'Audio recording and management',
    },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        description: 'Check if the bot is ready and get bot information',
        responses: {
          200: {
            description: 'Success',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'healthy' },
                    timestamp: { type: 'string', format: 'date-time' },
                    uptime: { type: 'number', example: 12345 },
                    bot: {
                      type: 'object',
                      properties: {
                        ready: { type: 'boolean', example: true },
                        username: { type: 'string', example: 'MyBot' },
                        tag: { type: 'string', example: 'MyBot#1234' },
                        guilds: { type: 'number', example: 5 },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/voice/join': {
      post: {
        tags: ['Voice'],
        summary: 'Join voice channel',
        description: 'Make the bot join a Discord voice channel',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['guildId', 'channelId'],
                properties: {
                  guildId: {
                    type: 'string',
                    description: 'Discord server (guild) ID',
                    example: '1234567890123456789',
                  },
                  channelId: {
                    type: 'string',
                    description: 'Voice channel ID',
                    example: '9876543210987654321',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Successfully joined voice channel',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Successfully joined voice channel' },
                    data: {
                      type: 'object',
                      properties: {
                        channelId: { type: 'string' },
                        channelName: { type: 'string' },
                        guildId: { type: 'string' },
                        guildName: { type: 'string' },
                        status: { type: 'string', example: 'ready' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - validation error',
          },
          404: {
            description: 'Guild or channel not found',
          },
          500: {
            description: 'Internal server error',
          },
          503: {
            description: 'Bot is not ready',
          },
        },
      },
    },
    '/voice/leave': {
      post: {
        tags: ['Voice'],
        summary: 'Leave voice channel',
        description: 'Make the bot leave the voice channel in a guild',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['guildId'],
                properties: {
                  guildId: {
                    type: 'string',
                    description: 'Discord server (guild) ID',
                    example: '1234567890123456789',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Successfully left voice channel',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Successfully left voice channel' },
                    data: {
                      type: 'object',
                      properties: {
                        guildId: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - validation error',
          },
          404: {
            description: 'Bot is not in a voice channel in this guild',
          },
          500: {
            description: 'Internal server error',
          },
        },
      },
    },
    '/voice/connections': {
      get: {
        tags: ['Voice'],
        summary: 'Get active connections',
        description: 'List all active voice channel connections',
        responses: {
          200: {
            description: 'List of active connections',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        count: { type: 'number', example: 2 },
                        connections: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              guildId: { type: 'string' },
                              guildName: { type: 'string' },
                              status: { type: 'string', example: 'ready' },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/audio/start': {
      post: {
        tags: ['Audio'],
        summary: 'Start recording audio',
        description: 'Start recording audio from the voice channel the bot is connected to',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['guildId'],
                properties: {
                  guildId: {
                    type: 'string',
                    description: 'Discord server (guild) ID',
                    example: '1234567890123456789',
                  },
                  saveSeparateUsers: {
                    type: 'boolean',
                    default: true,
                    description: 'Save separate audio files per user',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Recording started successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        sessionId: { type: 'string' },
                        guildId: { type: 'string' },
                        guildName: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - bot not in voice channel or already recording',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: false },
                    error: {
                      type: 'object',
                      properties: {
                        message: { 
                          type: 'string', 
                          example: 'Bot is not connected to a voice channel in this guild. Please join a voice channel first.',
                        },
                        code: { type: 'string', example: 'BadRequestError' },
                      },
                    },
                  },
                },
              },
            },
          },
          404: {
            description: 'Guild not found',
          },
        },
      },
    },
    '/audio/stop': {
      post: {
        tags: ['Audio'],
        summary: 'Stop recording audio',
        description: 'Stop the active recording session',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['guildId'],
                properties: {
                  guildId: {
                    type: 'string',
                    description: 'Discord server (guild) ID',
                    example: '1234567890123456789',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Recording stopped successfully',
          },
          404: {
            description: 'No active recording',
          },
        },
      },
    },
    '/audio/status/{guildId}': {
      get: {
        tags: ['Audio'],
        summary: 'Get recording status',
        description: 'Get the current recording status for a guild',
        parameters: [
          {
            name: 'guildId',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
            },
            description: 'Discord guild ID',
          },
        ],
        responses: {
          200: {
            description: 'Recording status',
          },
        },
      },
    },
    '/audio/recordings': {
      get: {
        tags: ['Audio'],
        summary: 'Get active recordings',
        description: 'Get all currently active recording sessions',
        responses: {
          200: {
            description: 'List of active recordings',
          },
        },
      },
    },
    '/audio/sessions': {
      get: {
        tags: ['Audio'],
        summary: 'List recording sessions',
        description: 'List all completed recording sessions',
        responses: {
          200: {
            description: 'List of sessions',
          },
        },
      },
    },
    '/audio/sessions/{sessionId}': {
      get: {
        tags: ['Audio'],
        summary: 'Get session details',
        description: 'Get detailed information about a recording session',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
            },
            description: 'Session ID',
          },
        ],
        responses: {
          200: {
            description: 'Session details',
          },
          404: {
            description: 'Session not found',
          },
        },
      },
      delete: {
        tags: ['Audio'],
        summary: 'Delete session',
        description: 'Delete a recording session and all its files',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
            },
            description: 'Session ID',
          },
        ],
        responses: {
          200: {
            description: 'Session deleted',
          },
          404: {
            description: 'Session not found',
          },
        },
      },
    },
    '/audio/sessions/{sessionId}/download': {
      get: {
        tags: ['Audio'],
        summary: 'Download combined recording',
        description: 'Download the combined recording file (only sessionId needed, filename is always combined_recording.mp3)',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
            },
            description: 'Session ID',
            example: 'CSCI5308_Project_Server_2025-11-01T20-16-39',
          },
        ],
        responses: {
          200: {
            description: 'File download',
            content: {
              'audio/mpeg': {
                schema: {
                  type: 'string',
                  format: 'binary',
                },
              },
            },
          },
          403: {
            description: 'Access denied',
          },
          404: {
            description: 'Combined recording not found (session may use separate recordings)',
          },
        },
      },
    },
    '/audio/sessions/{sessionId}/users/{userDir}/files/{fileName}': {
      get: {
        tags: ['Audio'],
        summary: 'Download user audio file',
        description: 'Download an audio file from a user directory (for separate recordings)',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
            },
            description: 'Session ID',
          },
          {
            name: 'userDir',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
            },
            description: 'User directory name (e.g., 123456_username)',
          },
          {
            name: 'fileName',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
            },
            description: 'File name',
          },
        ],
        responses: {
          200: {
            description: 'File download',
            content: {
              'audio/mpeg': {
                schema: {
                  type: 'string',
                  format: 'binary',
                },
              },
            },
          },
          403: {
            description: 'Access denied',
          },
          404: {
            description: 'File not found',
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              message: { type: 'string' },
              code: { type: 'string' },
              details: { type: 'object' },
            },
          },
        },
      },
    },
  },
};

module.exports = swaggerDocument;