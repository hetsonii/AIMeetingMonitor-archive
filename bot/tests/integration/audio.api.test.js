const request = require('supertest');
const app = require('../../src/app');

// Mock dependencies
jest.mock('../../src/services/audio.service');
jest.mock('../../src/services/session-manager.service');
jest.mock('../../src/services/analytics.service');

const audioService = require('../../src/services/audio.service');
const sessionManagerService = require('../../src/services/session-manager.service');

describe('Audio API Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/audio/start', () => {
    it('should start recording successfully', async () => {
      audioService.startRecording.mockResolvedValue({
        sessionId: 'TestGuild_2025-11-08T00-00-00',
        guildId: '1234567890123456789',
        guildName: 'Test Guild',
        startTime: new Date(),
        recordingDir: '/app/recordings/TestGuild_2025-11-08T00-00-00',
        options: { format: 'mp3', saveSeparateUsers: true },
      });

      const response = await request(app)
        .post('/api/audio/start')
        .send({
          guildId: '1234567890123456789',
          saveSeparateUsers: true,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Recording started');
      expect(response.body.data.sessionId).toBeDefined();
      expect(audioService.startRecording).toHaveBeenCalledWith('1234567890123456789', {
        saveSeparateUsers: true,
      });
    });

    it('should start combined recording', async () => {
      audioService.startRecording.mockResolvedValue({
        sessionId: 'TestGuild_2025-11-08T00-00-00',
        guildId: '1234567890123456789',
        guildName: 'Test Guild',
        startTime: new Date(),
        options: { format: 'mp3', saveSeparateUsers: false },
      });

      const response = await request(app)
        .post('/api/audio/start')
        .send({
          guildId: '1234567890123456789',
          saveSeparateUsers: false,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(audioService.startRecording).toHaveBeenCalledWith('1234567890123456789', {
        saveSeparateUsers: false,
      });
    });

    it('should return 400 when already recording', async () => {
      const error = new Error('Already recording in this guild');
      error.name = 'BadRequestError';
      error.statusCode = 400;
      audioService.startRecording.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/audio/start')
        .send({
          guildId: '1234567890123456789',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Already recording');
    });

    it('should return 400 when bot not in voice channel', async () => {
      const error = new Error('Bot is not connected to a voice channel');
      error.name = 'BadRequestError';
      error.statusCode = 400;
      audioService.startRecording.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/audio/start')
        .send({
          guildId: '1234567890123456789',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('not connected');
    });

    it('should return 422 for missing guildId', async () => {
      const response = await request(app)
        .post('/api/audio/start')
        .send({})
        .expect(422);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/audio/stop', () => {
    it('should stop recording successfully', async () => {
      audioService.stopRecording.mockResolvedValue({
        sessionId: 'TestGuild_2025-11-08T00-00-00',
        guildId: '1234567890123456789',
        duration: 120,
        userCount: 2,
      });

      const response = await request(app)
        .post('/api/audio/stop')
        .send({
          guildId: '1234567890123456789',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('stopped');
      expect(audioService.stopRecording).toHaveBeenCalledWith('1234567890123456789');
    });

    it('should return 404 when no active recording', async () => {
      const error = new Error('No active recording session');
      error.name = 'NotFoundError';
      error.statusCode = 404;
      audioService.stopRecording.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/audio/stop')
        .send({
          guildId: '1234567890123456789',
        })
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/audio/recordings', () => {
    it('should return all active recordings', async () => {
      audioService.getAllRecordings.mockReturnValue([
        {
          sessionId: 'Session1',
          guildId: '1234567890123456789',
          guildName: 'Test Guild',
          duration: 60,
          userCount: 2,
        },
      ]);

      const response = await request(app)
        .get('/api/audio/recordings')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.count).toBe(1);
      expect(response.body.data.recordings).toHaveLength(1);
    });

    it('should return empty list when no recordings', async () => {
      audioService.getAllRecordings.mockReturnValue([]);

      const response = await request(app)
        .get('/api/audio/recordings')
        .expect(200);

      expect(response.body.data.count).toBe(0);
      expect(response.body.data.recordings).toHaveLength(0);
    });
  });

  describe('GET /api/audio/status/:guildId', () => {
    it('should return recording status for specific guild', async () => {
      audioService.getRecordingStatus.mockReturnValue({
        sessionId: 'TestSession',
        guildId: '1234567890123456789',
        isRecording: true,
        duration: 120,
        userCount: 2,
      });

      const response = await request(app)
        .get('/api/audio/status/1234567890123456789')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.isRecording).toBe(true);
      expect(audioService.getRecordingStatus).toHaveBeenCalledWith('1234567890123456789');
    });

    it('should return not recording message when no active recording', async () => {
      audioService.getRecordingStatus.mockReturnValue(null);

      const response = await request(app)
        .get('/api/audio/status/1234567890123456789')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.isRecording).toBe(false);
      expect(response.body.data.message).toContain('No active recording');
    });
  });

  describe('GET /api/audio/sessions', () => {
    it('should list all recording sessions', async () => {
      sessionManagerService.listSessions.mockResolvedValue([
        {
          sessionId: 'Session1',
          guildName: 'Test Guild',
          duration: 120,
          userCount: 2,
        },
      ]);

      const response = await request(app)
        .get('/api/audio/sessions')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.count).toBe(1);
      expect(response.body.data.sessions).toHaveLength(1);
    });

    it('should return empty list when no sessions', async () => {
      sessionManagerService.listSessions.mockResolvedValue([]);

      const response = await request(app)
        .get('/api/audio/sessions')
        .expect(200);

      expect(response.body.data.count).toBe(0);
    });
  });

  describe('DELETE /api/audio/sessions/:sessionId', () => {
    it('should delete session successfully', async () => {
      sessionManagerService.deleteSession.mockResolvedValue();

      const response = await request(app)
        .delete('/api/audio/sessions/TestSession_2025-11-08')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('deleted');
      expect(sessionManagerService.deleteSession).toHaveBeenCalledWith('TestSession_2025-11-08');
    });

    it('should return 404 when session not found', async () => {
      const error = new Error('Session not found');
      error.name = 'NotFoundError';
      error.statusCode = 404;
      sessionManagerService.deleteSession.mockRejectedValue(error);

      const response = await request(app)
        .delete('/api/audio/sessions/NonExistent')
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });
});