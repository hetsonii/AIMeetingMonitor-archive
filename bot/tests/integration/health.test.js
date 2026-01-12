const request = require('supertest');
const app = require('../../src/app');

// Mock discord service
jest.mock('../../src/services/discord.service', () => ({
  getBotInfo: jest.fn().mockReturnValue({
    ready: true,
    username: 'TestBot',
    tag: 'TestBot#1234',
    id: '123456789',
    guilds: 5,
  }),
  initialize: jest.fn().mockResolvedValue(),
  shutdown: jest.fn().mockResolvedValue(),
}));

describe('Health Endpoints', () => {
  describe('GET /api/health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body).toHaveProperty('status', 'healthy');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
    });

    it('should return valid timestamp format', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      const timestamp = new Date(response.body.timestamp);
      expect(timestamp).toBeInstanceOf(Date);
      expect(timestamp.toString()).not.toBe('Invalid Date');
    });

    it('should return uptime as a number', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(typeof response.body.uptime).toBe('number');
      expect(response.body.uptime).toBeGreaterThanOrEqual(0);
    });
  });

  describe('GET /', () => {
    it('should return service info', async () => {
      const response = await request(app)
        .get('/')
        .expect(200);

      expect(response.body).toHaveProperty('service');
      expect(response.body).toHaveProperty('version');
      expect(response.body).toHaveProperty('documentation');
      expect(response.body).toHaveProperty('status', 'running');
    });
  });

  describe('GET /api-docs.json', () => {
    it('should return OpenAPI specification', async () => {
      const response = await request(app)
        .get('/api-docs.json')
        .expect(200);

      expect(response.body).toHaveProperty('openapi');
      expect(response.body).toHaveProperty('info');
      expect(response.body).toHaveProperty('paths');
    });
  });
});