const request = require('supertest');
const app = require('../../src/app');

// Mock dependencies
jest.mock('../../src/services/discord.service');
jest.mock('../../src/services/voice.service');

const voiceService = require('../../src/services/voice.service');

describe('Voice API Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/voice/join', () => {
    it('should join voice channel successfully', async () => {
      voiceService.joinChannel.mockResolvedValue({
        channelId: '1112223334445556666',
        channelName: 'test-channel',
        guildId: '4445556667778889999',
        guildName: 'Test Guild',
        status: 'ready',
      });

      const response = await request(app)
        .post('/api/voice/join')
        .send({
          guildId: '4445556667778889999',
          channelId: '1112223334445556666',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Successfully joined voice channel');
      expect(response.body.data.channelId).toBe('1112223334445556666');
      expect(voiceService.joinChannel).toHaveBeenCalledWith('4445556667778889999', '1112223334445556666');
    });

    it('should return 422 for missing guildId', async () => {
      const response = await request(app)
        .post('/api/voice/join')
        .send({
          channelId: '1112223334445556666',
        })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toHaveProperty('message');
    });

    it('should return 422 for missing channelId', async () => {
      const response = await request(app)
        .post('/api/voice/join')
        .send({
          guildId: '4445556667778889999',
        })
        .expect(422);

      expect(response.body.success).toBe(false);
    });

    it('should return 422 for invalid guildId format', async () => {
      const response = await request(app)
        .post('/api/voice/join')
        .send({
          guildId: 'invalid',
          channelId: '1112223334445556666',
        })
        .expect(422);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/voice/leave', () => {
    it('should leave voice channel successfully', async () => {
      voiceService.leaveChannel.mockReturnValue({
        guildId: '4445556667778889999',
        guildName: 'Test Guild',
      });

      const response = await request(app)
        .post('/api/voice/leave')
        .send({
          guildId: '4445556667778889999',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Successfully left voice channel');
      expect(voiceService.leaveChannel).toHaveBeenCalledWith('4445556667778889999');
    });

    it('should return 422 for missing guildId', async () => {
      const response = await request(app)
        .post('/api/voice/leave')
        .send({})
        .expect(422);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/voice/connections', () => {
    it('should return active voice connections', async () => {
      voiceService.getActiveConnections.mockReturnValue([
        {
          guildId: '4445556667778889999',
          guildName: 'Test Guild',
          status: 'ready',
        },
      ]);

      const response = await request(app)
        .get('/api/voice/connections')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.connections).toHaveLength(1);
      expect(response.body.data.count).toBe(1);
    });

    it('should return empty array when no connections', async () => {
      voiceService.getActiveConnections.mockReturnValue([]);

      const response = await request(app)
        .get('/api/voice/connections')
        .expect(200);

      expect(response.body.data.connections).toHaveLength(0);
      expect(response.body.data.count).toBe(0);
    });
  });
});