const { EventEmitter } = require('events');

// Mock child_process
jest.mock('child_process', () => ({
  spawn: jest.fn(),
}));

// Mock prism-media
jest.mock('prism-media', () => ({
  opus: {
    Decoder: jest.fn().mockImplementation(() => ({
      pipe: jest.fn().mockReturnThis(),
      on: jest.fn(),
      end: jest.fn(),
      destroy: jest.fn(),
      destroyed: false,
    })),
  },
}));

const { spawn } = require('child_process');
const audioProcessorService = require('../../src/services/audio-processor.service');

describe('Audio Processor Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createDecoder', () => {
    it('should create Opus decoder', () => {
      const decoder = audioProcessorService.createDecoder();

      expect(decoder).toBeDefined();
      expect(typeof decoder.pipe).toBe('function');
    });
  });

  describe('createFFmpegProcess', () => {
    it('should spawn FFmpeg with correct arguments', () => {
      const mockProcess = new EventEmitter();
      mockProcess.stdin = new EventEmitter();
      mockProcess.stderr = new EventEmitter();
      mockProcess.killed = false;
      spawn.mockReturnValue(mockProcess);

      const ffmpeg = audioProcessorService.createFFmpegProcess('/path/to/output.mp3');

      expect(spawn).toHaveBeenCalledWith(
        'ffmpeg',
        expect.arrayContaining([
          '-f', 's16le',
          '-ar', '48000',
          '-ac', '2',
          '-i', 'pipe:0',
          '-acodec', 'libmp3lame',
          '-b:a', '128k',
          '-y',
          '/path/to/output.mp3',
        ]),
        expect.objectContaining({
          windowsHide: true,
        })
      );
    });
  });

  describe('setupSeparateRecording', () => {
    it('should setup audio pipeline correctly', () => {
      const opusStream = {
        pipe: jest.fn().mockReturnThis(),
        on: jest.fn(),
      };
      const decoder = {
        pipe: jest.fn().mockReturnThis(),
        on: jest.fn(),
      };
      const ffmpeg = {
        stdin: {},
        stderr: new EventEmitter(),
        on: jest.fn(),
      };

      const result = audioProcessorService.setupSeparateRecording(
        opusStream,
        decoder,
        ffmpeg,
        'testuser'
      );

      expect(opusStream.pipe).toHaveBeenCalledWith(decoder);
      expect(decoder.pipe).toHaveBeenCalledWith(ffmpeg.stdin);
      expect(result).toEqual({ opusStream, decoder, ffmpeg });
    });

    it('should register error handlers', () => {
      const opusStream = {
        pipe: jest.fn().mockReturnThis(),
        on: jest.fn(),
      };
      const decoder = {
        pipe: jest.fn().mockReturnThis(),
        on: jest.fn(),
      };
      const ffmpeg = {
        stdin: {},
        stderr: new EventEmitter(),
        on: jest.fn(),
      };

      audioProcessorService.setupSeparateRecording(opusStream, decoder, ffmpeg, 'testuser');

      expect(opusStream.on).toHaveBeenCalledWith('error', expect.any(Function));
      expect(decoder.on).toHaveBeenCalledWith('error', expect.any(Function));
    });
  });

  describe('setupCombinedRecording', () => {
    it('should setup combined pipeline with end: false', () => {
      const opusStream = {
        pipe: jest.fn().mockReturnThis(),
        on: jest.fn(),
      };
      const decoder = {
        pipe: jest.fn().mockReturnThis(),
        on: jest.fn(),
      };
      const combinedStream = {};

      const result = audioProcessorService.setupCombinedRecording(
        opusStream,
        decoder,
        combinedStream,
        'testuser'
      );

      expect(opusStream.pipe).toHaveBeenCalledWith(decoder);
      expect(decoder.pipe).toHaveBeenCalledWith(combinedStream, { end: false });
      expect(result).toEqual({ opusStream, decoder });
    });
  });

  describe('cleanupSeparateStream', () => {
    it('should cleanup all streams properly', async () => {
      const mockProcess = new EventEmitter();
      mockProcess.stdin = { end: jest.fn() };
      mockProcess.kill = jest.fn();
      mockProcess.killed = false;

      const streamInfo = {
        opusStream: { destroy: jest.fn(), destroyed: false },
        decoder: { end: jest.fn(), destroyed: false },
        ffmpeg: mockProcess,
      };

      // Simulate FFmpeg closing
      setTimeout(() => mockProcess.emit('close'), 50);

      await audioProcessorService.cleanupSeparateStream(streamInfo);

      expect(streamInfo.opusStream.destroy).toHaveBeenCalled();
      expect(streamInfo.decoder.end).toHaveBeenCalled();
      expect(mockProcess.stdin.end).toHaveBeenCalled();
    });

    it('should handle already destroyed streams', async () => {
      const streamInfo = {
        opusStream: { destroy: jest.fn(), destroyed: true },
        decoder: { end: jest.fn(), destroyed: true },
        ffmpeg: { stdin: { end: jest.fn() }, killed: true },
      };

      await audioProcessorService.cleanupSeparateStream(streamInfo);

      // Should not throw errors
      expect(streamInfo.opusStream.destroy).not.toHaveBeenCalled();
    });
  });

  describe('cleanupCombinedStream', () => {
    it('should cleanup combined stream without closing FFmpeg', () => {
      const streamInfo = {
        opusStream: { destroy: jest.fn(), destroyed: false },
        decoder: { unpipe: jest.fn(), end: jest.fn(), destroyed: false },
      };

      audioProcessorService.cleanupCombinedStream(streamInfo);

      expect(streamInfo.opusStream.destroy).toHaveBeenCalled();
      expect(streamInfo.decoder.unpipe).toHaveBeenCalled();
      expect(streamInfo.decoder.end).toHaveBeenCalled();
    });
  });

  describe('closeCombinedFFmpeg', () => {
    it('should close FFmpeg process gracefully', async () => {
      const mockProcess = new EventEmitter();
      mockProcess.stdin = { end: jest.fn() };
      mockProcess.kill = jest.fn();
      mockProcess.killed = false;

      // Simulate FFmpeg closing immediately
      setTimeout(() => mockProcess.emit('close'), 50);

      await audioProcessorService.closeCombinedFFmpeg(mockProcess);

      expect(mockProcess.stdin.end).toHaveBeenCalled();
    });

    it('should force kill if timeout reached', async () => {
      const mockProcess = new EventEmitter();
      mockProcess.stdin = { end: jest.fn() };
      mockProcess.kill = jest.fn();
      mockProcess.killed = false;

      // Don't emit close event - force timeout
      await audioProcessorService.closeCombinedFFmpeg(mockProcess);

      expect(mockProcess.kill).toHaveBeenCalledWith('SIGTERM');
    }, 5000);
  });
});