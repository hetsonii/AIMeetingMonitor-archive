const fs = require('fs').promises;
const path = require('path');

// Mock logger to avoid winston-daily-rotate-file issues
jest.mock('../../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

// Mock fs
jest.mock('fs', () => ({
  promises: {
    mkdir: jest.fn(),
    writeFile: jest.fn(),
    readFile: jest.fn(),
    readdir: jest.fn(),
    access: jest.fn(),
    rm: jest.fn(),
  },
}));

const sessionManagerService = require('../../src/services/session-manager.service');

describe('Session Manager Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createSessionDirectory', () => {
    it('should create session directory with correct naming', async () => {
      fs.mkdir.mockResolvedValue();

      const result = await sessionManagerService.createSessionDirectory('Test Guild');

      expect(result.sessionId).toMatch(/Test_Guild_\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}/);
      expect(result.sessionDir).toContain('recordings');
      expect(fs.mkdir).toHaveBeenCalled();
    });

    it('should sanitize guild name', async () => {
      fs.mkdir.mockResolvedValue();

      const result = await sessionManagerService.createSessionDirectory('Guild@#$Name!');

      expect(result.sessionId).toMatch(/Guild___Name_/);
    });
  });

  describe('createUserDirectory', () => {
    it('should create user directory', async () => {
      fs.mkdir.mockResolvedValue();

      const result = await sessionManagerService.createUserDirectory(
        '/app/recordings/session',
        '123456',
        'testuser'
      );

      expect(result).toContain('123456_testuser');
      expect(fs.mkdir).toHaveBeenCalled();
    });
  });

  describe('saveSessionMetadata', () => {
    it('should save metadata as JSON', async () => {
      fs.writeFile.mockResolvedValue();

      const metadata = {
        sessionId: 'test-session',
        duration: 120,
        userCount: 2,
      };

      await sessionManagerService.saveSessionMetadata('/app/recordings/session', metadata);

      expect(fs.writeFile).toHaveBeenCalled();
      const call = fs.writeFile.mock.calls[0];
      expect(call[0]).toContain('session_info.json');
      // JSON is pretty-printed with spaces, so check for sessionId presence
      expect(call[1]).toContain('test-session');
    });
  });

  describe('listSessions', () => {
    it('should list all sessions sorted by date', async () => {
      const mockDirs = [
        { name: 'Session1', isDirectory: () => true },
        { name: 'Session2', isDirectory: () => true },
      ];

      fs.readdir.mockResolvedValue(mockDirs);
      fs.readFile
        .mockResolvedValueOnce(JSON.stringify({
          sessionId: 'Session1',
          startTime: '2025-11-08T10:00:00Z',
          userCount: 2,
        }))
        .mockResolvedValueOnce(JSON.stringify({
          sessionId: 'Session2',
          startTime: '2025-11-08T11:00:00Z',
          userCount: 3,
        }));

      const sessions = await sessionManagerService.listSessions();

      expect(sessions).toHaveLength(2);
      expect(sessions[0].sessionId).toBe('Session2'); // Newest first
      expect(sessions[1].sessionId).toBe('Session1');
    });

    it('should skip sessions without valid metadata', async () => {
      const mockDirs = [
        { name: 'Session1', isDirectory: () => true },
        { name: 'Session2', isDirectory: () => true },
      ];

      fs.readdir.mockResolvedValue(mockDirs);
      fs.readFile
        .mockResolvedValueOnce(JSON.stringify({ sessionId: 'Session1' }))
        .mockRejectedValueOnce(new Error('File not found'));

      const sessions = await sessionManagerService.listSessions();

      expect(sessions).toHaveLength(1);
      expect(sessions[0].sessionId).toBe('Session1');
    });

    it('should handle empty recordings directory', async () => {
      fs.readdir.mockResolvedValue([]);

      const sessions = await sessionManagerService.listSessions();

      expect(sessions).toHaveLength(0);
    });
  });

  describe('getSession', () => {
    it('should return session with combined recording', async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockResolvedValue(JSON.stringify({
        sessionId: 'TestSession',
        userCount: 2,
      }));
      fs.readdir
        .mockResolvedValueOnce([
          { name: 'combined_recording.mp3', isFile: () => true, isDirectory: () => false },
          { name: 'session_info.json', isFile: () => true, isDirectory: () => false },
        ]);

      const result = await sessionManagerService.getSession('TestSession');

      expect(result.recordingType).toBe('combined');
      expect(result.sessionId).toBe('TestSession');
    });

    it('should return session with separate recordings', async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockResolvedValue(JSON.stringify({
        sessionId: 'TestSession',
      }));
      fs.readdir
        .mockResolvedValueOnce([
          { name: '123_user1', isFile: () => false, isDirectory: () => true },
          { name: 'session_info.json', isFile: () => true, isDirectory: () => false },
        ])
        .mockResolvedValueOnce(['user1_recording.mp3']);

      const result = await sessionManagerService.getSession('TestSession');

      expect(result.recordingType).toBe('separate');
      expect(result.users).toHaveLength(1);
    });
  });

  describe('deleteSession', () => {
    it('should delete session successfully', async () => {
      fs.access.mockResolvedValue();
      fs.rm.mockResolvedValue();

      await sessionManagerService.deleteSession('TestSession');

      expect(fs.rm).toHaveBeenCalled();
      const call = fs.rm.mock.calls[0];
      expect(call[0]).toContain('TestSession');
      expect(call[1]).toEqual({ recursive: true, force: true });
    });

    it('should throw error when session not found', async () => {
      fs.access.mockRejectedValue(new Error('Not found'));

      await expect(sessionManagerService.deleteSession('NonExistent'))
        .rejects.toThrow('Session NonExistent not found');
    });
  });

  describe('formatDuration', () => {
    it('should format seconds only', () => {
      expect(sessionManagerService.formatDuration(30)).toBe('30s');
    });

    it('should format minutes and seconds', () => {
      expect(sessionManagerService.formatDuration(90)).toBe('1m 30s');
    });

    it('should format hours, minutes, and seconds', () => {
      expect(sessionManagerService.formatDuration(3665)).toBe('1h 1m 5s');
    });

    it('should handle zero', () => {
      expect(sessionManagerService.formatDuration(0)).toBe('0s');
    });
  });
});