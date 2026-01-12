const analyticsService = require('../../src/services/analytics.service');

// Mock fs and logger
jest.mock('fs', () => ({
  promises: {
    readFile: jest.fn(),
    writeFile: jest.fn(),
    access: jest.fn(),
  },
}));

jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const fs = require('fs').promises;

describe('Analytics Service', () => {
  describe('createUserAnalytics', () => {
    it('should create analytics object with correct structure', () => {
      const analytics = analyticsService.createUserAnalytics('123', 'TestUser');

      expect(analytics).toMatchObject({
        userId: '123',
        username: 'TestUser',
        totalBytes: 0,
        audioChunks: 0,
        speakingDuration: 0,
        silenceDuration: 0,
        averageChunkSize: 0,
        peakChunkSize: 0,
      });
      expect(analytics.startTime).toBeInstanceOf(Date);
    });
  });

  describe('updateUserAnalytics', () => {
    it('should update analytics with chunk data', () => {
      const analytics = analyticsService.createUserAnalytics('123', 'TestUser');
      const chunk = Buffer.alloc(1500);

      analyticsService.updateUserAnalytics(analytics, chunk, 20); // milliseconds

      expect(analytics.totalBytes).toBe(1500);
      expect(analytics.audioChunks).toBe(1);
      expect(analytics.speakingDuration).toBeCloseTo(0.02);
      expect(analytics.peakChunkSize).toBe(1500);
    });

    it('should detect silence for small chunks', () => {
      const analytics = analyticsService.createUserAnalytics('123', 'TestUser');
      const smallChunk = Buffer.alloc(500);

      analyticsService.updateUserAnalytics(analytics, smallChunk, 20); // milliseconds

      expect(analytics.silenceDuration).toBeCloseTo(0.02);
    });

    it('should track peak chunk size', () => {
      const analytics = analyticsService.createUserAnalytics('123', 'TestUser');

      analyticsService.updateUserAnalytics(analytics, Buffer.alloc(1000), 20);
      analyticsService.updateUserAnalytics(analytics, Buffer.alloc(2000), 20);
      analyticsService.updateUserAnalytics(analytics, Buffer.alloc(1500), 20);

      expect(analytics.peakChunkSize).toBe(2000);
    });
  });

  describe('finalizeUserAnalytics', () => {
    it('should calculate final analytics correctly', async () => {
      const analytics = analyticsService.createUserAnalytics('123', 'TestUser');
      
      // Wait a tiny bit to ensure actualDuration > 0
      await new Promise(resolve => setTimeout(resolve, 10));
      
      analyticsService.finalizeUserAnalytics(analytics, 10000, 5);

      expect(analytics.endTime).toBeInstanceOf(Date);
      expect(analytics.averageChunkSize).toBe(2000);
      expect(analytics.actualDuration).toBeGreaterThanOrEqual(0);
    });
  });

  describe('calculateSessionAnalytics', () => {
    it('should calculate session analytics correctly', () => {
      const session = {
        sessionId: 'test-session',
        guildName: 'Test Guild',
        startTime: new Date(),
        analytics: {
          users: new Map([
            ['user1', {
              userId: 'user1',
              username: 'User1',
              totalBytes: 10000,
              audioChunks: 5,
              speakingDuration: 60,
              silenceDuration: 5,
              peakChunkSize: 3000,
              startTime: new Date(),
              endTime: new Date(),
            }],
            ['user2', {
              userId: 'user2',
              username: 'User2',
              totalBytes: 5000,
              audioChunks: 3,
              speakingDuration: 30,
              silenceDuration: 2,
              peakChunkSize: 2000,
              startTime: new Date(),
              endTime: new Date(),
            }],
          ]),
        },
      };

      const result = analyticsService.calculateSessionAnalytics(session, 120);

      expect(result.aggregateStats.totalSpeakingTime).toBe(90);
      expect(result.aggregateStats.totalBytesProcessed).toBe(15000);
      expect(result.userAnalytics).toHaveLength(2);
      expect(result.userAnalytics[0].rank).toBe(1);
      expect(result.userAnalytics[0].username).toBe('User1');
      expect(result.insights).toBeDefined();
      expect(Array.isArray(result.insights)).toBe(true);
    });

    it('should sort users by speaking time', () => {
      const session = {
        sessionId: 'test',
        guildName: 'Test',
        startTime: new Date(),
        analytics: {
          users: new Map([
            ['user1', { userId: 'user1', username: 'Quiet', speakingDuration: 10, totalBytes: 1000, audioChunks: 1 }],
            ['user2', { userId: 'user2', username: 'Talkative', speakingDuration: 50, totalBytes: 5000, audioChunks: 5 }],
          ]),
        },
      };

      const result = analyticsService.calculateSessionAnalytics(session, 60);

      expect(result.userAnalytics[0].username).toBe('Talkative');
      expect(result.userAnalytics[1].username).toBe('Quiet');
    });

    it('should calculate speaking percentages correctly', () => {
      const session = {
        sessionId: 'test',
        guildName: 'Test',
        startTime: new Date(),
        analytics: {
          users: new Map([
            ['user1', { userId: 'user1', username: 'User1', speakingDuration: 60, totalBytes: 1000, audioChunks: 1 }],
            ['user2', { userId: 'user2', username: 'User2', speakingDuration: 40, totalBytes: 1000, audioChunks: 1 }],
          ]),
        },
      };

      const result = analyticsService.calculateSessionAnalytics(session, 100);

      expect(result.userAnalytics[0].speakingPercentage).toBe(60);
      expect(result.userAnalytics[1].speakingPercentage).toBe(40);
    });
  });

  describe('generateInsights', () => {
    it('should identify top speaker', () => {
      const userAnalytics = [
        { username: 'User1', speakingTime: 100, speakingTimeFormatted: '1m 40s', speakingPercentage: 60 },
        { username: 'User2', speakingTime: 50, speakingTimeFormatted: '50s', speakingPercentage: 40 },
      ];

      const insights = analyticsService.generateInsights(userAnalytics, 150, 200);

      const topSpeaker = insights.find(i => i.type === 'top_speaker');
      expect(topSpeaker).toBeDefined();
      expect(topSpeaker.details.username).toBe('User1');
    });

    it('should detect imbalanced participation', () => {
      const userAnalytics = [
        { username: 'User1', speakingPercentage: 80 },
        { username: 'User2', speakingPercentage: 20 },
      ];

      const insights = analyticsService.generateInsights(userAnalytics, 100, 120);

      const imbalance = insights.find(i => i.type === 'imbalance');
      expect(imbalance).toBeDefined();
    });

    it('should detect balanced participation', () => {
      const userAnalytics = [
        { username: 'User1', speakingPercentage: 35 },
        { username: 'User2', speakingPercentage: 33 },
        { username: 'User3', speakingPercentage: 32 },
      ];

      const insights = analyticsService.generateInsights(userAnalytics, 100, 120);

      const balanced = insights.find(i => i.type === 'balanced');
      expect(balanced).toBeDefined();
    });

    it('should detect dominant speaker', () => {
      const userAnalytics = [
        { username: 'Dominator', speakingPercentage: 75 },
        { username: 'User2', speakingPercentage: 15 },
        { username: 'User3', speakingPercentage: 10 },
      ];

      const insights = analyticsService.generateInsights(userAnalytics, 100, 120);

      const dominance = insights.find(i => i.type === 'dominance');
      expect(dominance).toBeDefined();
      expect(dominance.details.username).toBe('Dominator');
    });

    it('should detect low activity', () => {
      const userAnalytics = [
        { username: 'User1', speakingPercentage: 100 },
      ];

      const insights = analyticsService.generateInsights(userAnalytics, 20, 100);

      const lowActivity = insights.find(i => i.type === 'low_activity');
      expect(lowActivity).toBeDefined();
    });

    it('should detect high activity', () => {
      const userAnalytics = [
        { username: 'User1', speakingPercentage: 100 },
      ];

      const insights = analyticsService.generateInsights(userAnalytics, 80, 100);

      const highActivity = insights.find(i => i.type === 'high_activity');
      expect(highActivity).toBeDefined();
    });

    it('should handle empty user analytics', () => {
      const insights = analyticsService.generateInsights([], 0, 100);

      expect(insights).toHaveLength(1);
      expect(insights[0].type).toBe('info');
    });

    it('should identify least speaker when multiple users', () => {
      const userAnalytics = [
        { username: 'Talkative', speakingPercentage: 60, speakingTimeFormatted: '60s' },
        { username: 'Quiet', speakingPercentage: 40, speakingTimeFormatted: '40s' },
      ];

      const insights = analyticsService.generateInsights(userAnalytics, 100, 120);

      const leastSpeaker = insights.find(i => i.type === 'least_speaker');
      expect(leastSpeaker).toBeDefined();
      expect(leastSpeaker.details.username).toBe('Quiet');
    });
  });

  describe('getSessionAnalytics', () => {
    it('should read analytics from file', async () => {
      const analyticsData = {
        aggregateStats: { totalSpeakingTime: 120 },
      };

      fs.access.mockResolvedValue();
      fs.readFile.mockResolvedValue(JSON.stringify(analyticsData));

      const result = await analyticsService.getSessionAnalytics('TestSession');

      expect(result).toEqual(analyticsData);
    });
  });

  describe('saveAnalytics', () => {
    it('should save analytics to file', async () => {
      fs.writeFile.mockResolvedValue();

      const analyticsData = {
        aggregateStats: {},
        userAnalytics: [],
      };

      await analyticsService.saveAnalytics('/app/recordings/session', analyticsData);

      expect(fs.writeFile).toHaveBeenCalled();
      const call = fs.writeFile.mock.calls[0];
      expect(call[0]).toContain('analytics.json');
    });
  });

  describe('Helper methods', () => {
    it('should format duration correctly', () => {
      expect(analyticsService._formatDuration(30)).toBe('30s');
      expect(analyticsService._formatDuration(90)).toBe('1m 30s');
      expect(analyticsService._formatDuration(3665)).toBe('1h 1m 5s');
    });

    it('should format bytes correctly', () => {
      expect(analyticsService._formatBytes(0)).toBe('0 Bytes');
      expect(analyticsService._formatBytes(1024)).toBe('1 KB');
      expect(analyticsService._formatBytes(1048576)).toBe('1 MB');
      expect(analyticsService._formatBytes(1073741824)).toBe('1 GB');
    });
  });
});