// Mock logger first
jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

// Mock services
jest.mock('../../src/services/audio.service');
jest.mock('../../src/services/session-manager.service');
jest.mock('../../src/services/analytics.service');
jest.mock('fs', () => ({
  promises: {
    access: jest.fn(),
  },
}));

const audioController = require('../../src/controllers/audio.controller');
const audioService = require('../../src/services/audio.service');
const sessionManagerService = require('../../src/services/session-manager.service');
const analyticsService = require('../../src/services/analytics.service');
const fs = require('fs').promises;

describe('Audio Controller', () => {
  let req, res;

  beforeEach(() => {
    req = {
      body: {},
      params: {},
    };
    res = {
      json: jest.fn(),
      status: jest.fn().mockReturnThis(),
      download: jest.fn(),
    };
    jest.clearAllMocks();
    sessionManagerService.audioDir = '/app/recordings';
  });

  describe('startRecording', () => {
    it('should start recording', async () => {
      req.body = { guildId: '1234567890123456789', saveSeparateUsers: true };
      audioService.startRecording.mockResolvedValue({
        sessionId: 'test-session',
      });

      await audioController.startRecording(req, res);

      expect(audioService.startRecording).toHaveBeenCalledWith('1234567890123456789', {
        saveSeparateUsers: true,
      });
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
        })
      );
    });
  });

  describe('stopRecording', () => {
    it('should stop recording', async () => {
      req.body = { guildId: '1234567890123456789' };
      audioService.stopRecording.mockResolvedValue({
        sessionId: 'test-session',
      });

      await audioController.stopRecording(req, res);

      expect(audioService.stopRecording).toHaveBeenCalledWith('1234567890123456789');
      expect(res.json).toHaveBeenCalled();
    });
  });

  describe('getStatus', () => {
    it('should return status for specific guild', async () => {
      req.params = { guildId: '1234567890123456789' };
      audioService.getRecordingStatus.mockReturnValue({
        isRecording: true,
      });

      await audioController.getStatus(req, res);

      expect(audioService.getRecordingStatus).toHaveBeenCalledWith('1234567890123456789');
      expect(res.json).toHaveBeenCalled();
    });

    it('should return not recording when no active session', async () => {
      req.params = { guildId: '1234567890123456789' };
      audioService.getRecordingStatus.mockReturnValue(null);

      await audioController.getStatus(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isRecording: false,
          }),
        })
      );
    });
  });

  describe('getAllRecordings', () => {
    it('should return all recordings', async () => {
      audioService.getAllRecordings.mockReturnValue([
        { sessionId: 'session1' },
      ]);

      await audioController.getAllRecordings(req, res);

      expect(audioService.getAllRecordings).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            count: 1,
          }),
        })
      );
    });
  });

  describe('listSessions', () => {
    it('should list all sessions', async () => {
      sessionManagerService.listSessions.mockResolvedValue([
        { sessionId: 'session1' },
      ]);

      await audioController.listSessions(req, res);

      expect(res.json).toHaveBeenCalled();
    });
  });

  describe('getSession', () => {
    it('should get session details', async () => {
      req.params = { sessionId: 'test-session' };
      sessionManagerService.getSession.mockResolvedValue({
        sessionId: 'test-session',
      });

      await audioController.getSession(req, res);

      expect(sessionManagerService.getSession).toHaveBeenCalledWith('test-session');
      expect(res.json).toHaveBeenCalled();
    });
  });

  describe('getSessionAnalytics', () => {
    it('should get session analytics', async () => {
      req.params = { sessionId: 'test-session' };
      analyticsService.getSessionAnalytics.mockResolvedValue({
        aggregateStats: {},
      });

      await audioController.getSessionAnalytics(req, res);

      expect(analyticsService.getSessionAnalytics).toHaveBeenCalledWith('test-session');
      expect(res.json).toHaveBeenCalled();
    });
  });

  describe('downloadCombinedRecording', () => {
    it('should download combined recording', async () => {
      req.params = { sessionId: 'test-session' };
      fs.access.mockResolvedValue();

      await audioController.downloadCombinedRecording(req, res);

      expect(res.download).toHaveBeenCalled();
    });

    it('should return 404 when file not found', async () => {
      req.params = { sessionId: 'test-session' };
      fs.access.mockRejectedValue(new Error('Not found'));

      await audioController.downloadCombinedRecording(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('downloadUserFile', () => {
    it('should download user file', async () => {
      req.params = {
        sessionId: 'test-session',
        userDir: '123456_testuser',
        fileName: 'testuser_recording.mp3',
      };
      fs.access.mockResolvedValue();

      await audioController.downloadUserFile(req, res);

      expect(res.download).toHaveBeenCalled();
    });

    it('should return 404 when file not found', async () => {
      req.params = {
        sessionId: 'test-session',
        userDir: '123456_testuser',
        fileName: 'testuser_recording.mp3',
      };
      fs.access.mockRejectedValue(new Error('Not found'));

      await audioController.downloadUserFile(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('downloadCombinedFile', () => {
    it('should download file', async () => {
      req.params = {
        sessionId: 'test-session',
        fileName: 'combined_recording.mp3',
      };
      fs.access.mockResolvedValue();

      await audioController.downloadCombinedFile(req, res);

      expect(res.download).toHaveBeenCalled();
    });

    it('should return 404 when file not found', async () => {
      req.params = {
        sessionId: 'test-session',
        fileName: 'combined_recording.mp3',
      };
      fs.access.mockRejectedValue(new Error('Not found'));

      await audioController.downloadCombinedFile(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('deleteSession', () => {
    it('should delete session', async () => {
      req.params = { sessionId: 'test-session' };
      sessionManagerService.deleteSession.mockResolvedValue();

      await audioController.deleteSession(req, res);

      expect(sessionManagerService.deleteSession).toHaveBeenCalledWith('test-session');
      expect(res.json).toHaveBeenCalled();
    });
  });
});