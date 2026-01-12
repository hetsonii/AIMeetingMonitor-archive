const request = require('supertest');
const app = require('../../src/app');

jest.mock('../../src/services/discord.service');
jest.mock('../../src/services/voice.service');
jest.mock('../../src/services/audio.service');
jest.mock('../../src/services/session-manager.service');

const audioService = require('../../src/services/audio.service');
const voiceService = require('../../src/services/voice.service');

describe('Edge Cases and Error Handling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Validation Edge Cases', () => {
    it('should reject empty request body', async () => {
      const response = await request(app)
        .post('/api/voice/join')
        .send({})
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('ValidationError');
    });

    it('should reject requests with wrong data types', async () => {
      const response = await request(app)
        .post('/api/audio/start')
        .send({
          guildId: 123456, // Should be string
          saveSeparateUsers: 'yes', // Should be boolean
        })
        .expect(422);

      expect(response.body.success).toBe(false);
    });

    it('should strip unknown fields from request', async () => {
      voiceService.joinChannel.mockResolvedValue({
        channelId: '111222333',
      });

      await request(app)
        .post('/api/voice/join')
        .send({
          guildId: '1234567890123456789',
          channelId: '9876543210987654321',
          extraField: 'should be removed',
          anotherExtra: 123,
        })
        .expect(200);

      // Validator should have stripped extra fields
      expect(voiceService.joinChannel).toHaveBeenCalledWith(
        '1234567890123456789',
        '9876543210987654321'
      );
    });

    it('should handle very long Discord IDs', async () => {
      const response = await request(app)
        .post('/api/voice/join')
        .send({
          guildId: '12345678901234567890123', // Too long
          channelId: '9876543210987654321',
        })
        .expect(422);

      expect(response.body.success).toBe(false);
    });

    it('should handle non-numeric Discord IDs', async () => {
      const response = await request(app)
        .post('/api/voice/join')
        .send({
          guildId: 'abc123def456ghi789',
          channelId: '9876543210987654321',
        })
        .expect(422);

      expect(response.body.success).toBe(false);
    });
  });

  describe('Concurrent Operations', () => {
    it('should prevent starting recording twice in same guild', async () => {
      audioService.startRecording
        .mockResolvedValueOnce({ sessionId: 'session1' })
        .mockRejectedValueOnce(
          Object.assign(new Error('Already recording'), {
            statusCode: 400,
            name: 'BadRequestError',
          })
        );

      await request(app)
        .post('/api/audio/start')
        .send({ guildId: '1234567890123456789' })
        .expect(200);

      const response = await request(app)
        .post('/api/audio/start')
        .send({ guildId: '1234567890123456789' })
        .expect(400);

      expect(response.body.error.message).toContain('Already recording');
    });

    it('should allow recording in different guilds simultaneously', async () => {
      audioService.startRecording
        .mockResolvedValueOnce({ sessionId: 'session1', guildId: '111' })
        .mockResolvedValueOnce({ sessionId: 'session2', guildId: '222' });

      const response1 = await request(app)
        .post('/api/audio/start')
        .send({ guildId: '1111111111111111111' })
        .expect(200);

      const response2 = await request(app)
        .post('/api/audio/start')
        .send({ guildId: '2222222222222222222' })
        .expect(200);

      expect(response1.body.success).toBe(true);
      expect(response2.body.success).toBe(true);
    });
  });

  describe('Rate Limiting', () => {
    it('should handle rapid sequential requests', async () => {
      audioService.getRecordingStatus.mockReturnValue(null);

      const requests = Array(10).fill().map(() =>
        request(app).get('/api/audio/status/4445556667778889999')
      );

      const responses = await Promise.all(requests);

      responses.forEach(response => {
        expect(response.status).toBe(200);
      });
    });
  });

  describe('Special Characters in Names', () => {
    it('should handle guild names with special characters', async () => {
      audioService.startRecording.mockResolvedValue({
        sessionId: 'Test___Guild_2025-11-08',
        guildName: 'Test @ Guild!',
      });

      const response = await request(app)
        .post('/api/audio/start')
        .send({ guildId: '4445556667778889999' })
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('Large Payloads', () => {
    it('should reject extremely large request bodies', async () => {
      const largePayload = {
        guildId: '1234567890123456789',
        data: 'x'.repeat(15 * 1024 * 1024), // 15MB
      };

      const response = await request(app)
        .post('/api/audio/start')
        .send(largePayload);

      // Should be rejected by body parser limit
      expect([413, 422]).toContain(response.status);
    });
  });

  describe('Content-Type Handling', () => {
    it('should require application/json content type', async () => {
      const response = await request(app)
        .post('/api/voice/join')
        .send('plain text data')
        .expect(422);

      expect(response.body.success).toBe(false);
    });
  });

  describe('CORS and Security Headers', () => {
    it('should include CORS headers', async () => {
      const response = await request(app)
        .get('/api/health');

      expect(response.headers).toHaveProperty('access-control-allow-origin');
    });

    it('should include security headers from helmet', async () => {
      const response = await request(app)
        .get('/api/health');

      expect(response.headers).toHaveProperty('x-content-type-options');
    });
  });

  describe('Method Not Allowed', () => {
    it('should return 404 for unsupported HTTP methods', async () => {
      const response = await request(app)
        .patch('/api/audio/start')
        .send({ guildId: '444555666' })
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });
});