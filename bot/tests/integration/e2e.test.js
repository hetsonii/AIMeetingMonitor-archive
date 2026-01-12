const request = require('supertest');
const app = require('../../src/app');

// Mock all services
jest.mock('../../src/services/discord.service');
jest.mock('../../src/services/voice.service');
jest.mock('../../src/services/audio.service');
jest.mock('../../src/services/session-manager.service');

const voiceService = require('../../src/services/voice.service');
const audioService = require('../../src/services/audio.service');
const sessionManagerService = require('../../src/services/session-manager.service');

describe('End-to-End Workflow Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Complete Recording Workflow', () => {
    it('should complete full recording flow: join -> start -> stop -> list', async () => {
      const guildId = '4445556667778889999';
      const channelId = '1112223334445556666';

      // 1. Join voice channel
      voiceService.joinChannel.mockResolvedValue({
        channelId,
        channelName: 'test-channel',
        guildId,
        guildName: 'Test Guild',
      });

      const joinResponse = await request(app)
        .post('/api/voice/join')
        .send({ guildId, channelId })
        .expect(200);

      expect(joinResponse.body.success).toBe(true);

      // 2. Start recording
      audioService.startRecording.mockResolvedValue({
        sessionId: 'TestGuild_2025-11-08T00-00-00',
        guildId,
      });

      const startResponse = await request(app)
        .post('/api/audio/start')
        .send({ guildId, saveSeparateUsers: true })
        .expect(200);

      expect(startResponse.body.success).toBe(true);
      const sessionId = startResponse.body.data.sessionId;

      // 3. Check status
      audioService.getRecordingStatus.mockReturnValue({
        sessionId,
        isRecording: true,
        duration: 30,
      });

      const statusResponse = await request(app)
        .get(`/api/audio/status/${guildId}`)
        .expect(200);

      expect(statusResponse.body.data.isRecording).toBe(true);

      // 4. Stop recording
      audioService.stopRecording.mockResolvedValue({
        sessionId,
        duration: 120,
        userCount: 2,
      });

      const stopResponse = await request(app)
        .post('/api/audio/stop')
        .send({ guildId })
        .expect(200);

      expect(stopResponse.body.success).toBe(true);

      // 5. List sessions
      sessionManagerService.listSessions.mockResolvedValue([
        { sessionId, duration: 120 },
      ]);

      const listResponse = await request(app)
        .get('/api/audio/sessions')
        .expect(200);

      expect(listResponse.body.data.sessions).toHaveLength(1);

      // 6. Leave voice channel
      voiceService.leaveChannel.mockReturnValue({ guildId });

      const leaveResponse = await request(app)
        .post('/api/voice/leave')
        .send({ guildId })
        .expect(200);

      expect(leaveResponse.body.success).toBe(true);
    });

    it('should handle combined recording workflow', async () => {
      const guildId = '4445556667778889999';
      const channelId = '1112223334445556666';

      voiceService.joinChannel.mockResolvedValue({
        channelId,
        guildId,
      });

      await request(app)
        .post('/api/voice/join')
        .send({ guildId, channelId })
        .expect(200);

      audioService.startRecording.mockResolvedValue({
        sessionId: 'TestGuild_2025-11-08T00-00-00',
        options: { saveSeparateUsers: false },
      });

      const startResponse = await request(app)
        .post('/api/audio/start')
        .send({ guildId, saveSeparateUsers: false })
        .expect(200);

      expect(audioService.startRecording).toHaveBeenCalledWith(guildId, {
        saveSeparateUsers: false,
      });
    });
  });

  describe('Error Scenarios', () => {
    it('should handle starting recording before joining channel', async () => {
      const error = new Error('Bot is not connected');
      error.statusCode = 400;
      error.name = 'BadRequestError';
      audioService.startRecording.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/audio/start')
        .send({ guildId: '4445556667778889999' })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('not connected');
    });

    it('should handle stopping non-existent recording', async () => {
      const error = new Error('No active recording');
      error.statusCode = 404;
      error.name = 'NotFoundError';
      audioService.stopRecording.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/audio/stop')
        .send({ guildId: '4445556667778889999' })
        .expect(404);

      expect(response.body.success).toBe(false);
    });

    it('should handle invalid Discord ID format', async () => {
      const response = await request(app)
        .post('/api/voice/join')
        .send({ guildId: 'invalid', channelId: 'invalid' })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('ValidationError');
    });
  });

  describe('404 Routes', () => {
    it('should return 404 for unknown routes', async () => {
      const response = await request(app)
        .get('/api/unknown/route')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('not found');
    });
  });
});