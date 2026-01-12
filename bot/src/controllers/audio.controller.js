const audioService = require('../services/audio.service');
const analyticsService = require('../services/analytics.service');
const sessionManagerService = require('../services/session-manager.service');
const path = require('path');

/**
 * Audio Controller
 */
class AudioController {
  /**
   * Start recording audio
   * @route POST /api/audio/start
   */
  async startRecording(req, res) {
    const { guildId, saveSeparateUsers } = req.body;
    
    const result = await audioService.startRecording(guildId, {
      saveSeparateUsers,
    });
    
    res.json({
      success: true,
      message: 'Recording started successfully (MP3 format)',
      data: result,
    });
  }

  /**
   * Stop recording audio
   * @route POST /api/audio/stop
   */
  async stopRecording(req, res) {
    const { guildId } = req.body;
    
    const result = await audioService.stopRecording(guildId);
    
    res.json({
      success: true,
      message: 'Recording stopped successfully',
      data: result,
    });
  }

  /**
   * Get recording status
   * @route GET /api/audio/status/:guildId
   */
  async getStatus(req, res) {
    const { guildId } = req.params;
    
    const status = audioService.getRecordingStatus(guildId);
    
    if (!status) {
      return res.json({
        success: true,
        data: {
          isRecording: false,
          message: 'No active recording in this guild',
        },
      });
    }
    
    res.json({
      success: true,
      data: status,
    });
  }

  /**
   * Get all active recordings
   * @route GET /api/audio/recordings
   */
  async getAllRecordings(req, res) {
    const recordings = audioService.getAllRecordings();
    
    res.json({
      success: true,
      data: {
        count: recordings.length,
        recordings,
      },
    });
  }

  /**
   * List all recording sessions
   * @route GET /api/audio/sessions
   */
  async listSessions(req, res) {
    const sessions = await sessionManagerService.listSessions();
    
    res.json({
      success: true,
      data: {
        count: sessions.length,
        sessions,
      },
    });
  }

  /**
   * Get session details
   * @route GET /api/audio/sessions/:sessionId
   */
  async getSession(req, res) {
    const { sessionId } = req.params;
    
    const session = await sessionManagerService.getSession(sessionId);
    
    res.json({
      success: true,
      data: session,
    });
  }

  /**
   * Download session audio file (separate user recording)
   * @route GET /api/audio/sessions/:sessionId/users/:userDir/files/:fileName
   */
  async downloadUserFile(req, res) {
    const { sessionId, userDir, fileName } = req.params;
    
    const filePath = path.join(sessionId, userDir, fileName);
    const fullPath = path.join(sessionManagerService.audioDir, filePath);
    
    // Security check: ensure file is within recordings directory
    const resolvedPath = path.resolve(fullPath);
    const baseDir = path.resolve(sessionManagerService.audioDir);
    
    if (!resolvedPath.startsWith(baseDir)) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN',
        },
      });
    }
    
    // Check if file exists
    try {
      await require('fs').promises.access(fullPath);
    } catch {
      return res.status(404).json({
        success: false,
        error: {
          message: 'File not found',
          code: 'NOT_FOUND',
        },
      });
    }
    
    res.download(fullPath, fileName);
  }

  /**
   * Download combined recording file (simplified - only sessionId needed)
   * @route GET /api/audio/sessions/:sessionId/download
   */
  async downloadCombinedRecording(req, res) {
    const { sessionId } = req.params;
    
    // Always use combined_recording.mp3 as the filename
    const fileName = 'combined_recording.mp3';
    const filePath = path.join(sessionId, fileName);
    const fullPath = path.join(sessionManagerService.audioDir, filePath);
    
    // Security check: ensure file is within recordings directory
    const resolvedPath = path.resolve(fullPath);
    const baseDir = path.resolve(sessionManagerService.audioDir);
    
    if (!resolvedPath.startsWith(baseDir)) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN',
        },
      });
    }
    
    // Check if file exists
    try {
      await require('fs').promises.access(fullPath);
    } catch {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Combined recording not found. This session may use separate user recordings.',
          code: 'NOT_FOUND',
        },
      });
    }
    
    res.download(fullPath, fileName);
  }

  /**
   * Download combined recording file
   * @route GET /api/audio/sessions/:sessionId/files/:fileName
   */
  async downloadCombinedFile(req, res) {
    const { sessionId, fileName } = req.params;
    
    const filePath = path.join(sessionId, fileName);
    const fullPath = path.join(sessionManagerService.audioDir, filePath);
    
    // Security check: ensure file is within recordings directory
    const resolvedPath = path.resolve(fullPath);
    const baseDir = path.resolve(sessionManagerService.audioDir);
    
    if (!resolvedPath.startsWith(baseDir)) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN',
        },
      });
    }
    
    // Check if file exists
    try {
      await require('fs').promises.access(fullPath);
    } catch {
      return res.status(404).json({
        success: false,
        error: {
          message: 'File not found',
          code: 'NOT_FOUND',
        },
      });
    }
    
    res.download(fullPath, fileName);
  }

  /**
   * Get session analytics
   * @route GET /api/audio/sessions/:sessionId/analytics
   */
  async getSessionAnalytics(req, res) {
    const { sessionId } = req.params;
    
    const analytics = await analyticsService.getSessionAnalytics(sessionId);
    
    res.json({
      success: true,
      data: analytics,
    });
  }

  /**
   * Delete a recording session
   * @route DELETE /api/audio/sessions/:sessionId
   */
  async deleteSession(req, res) {
    const { sessionId } = req.params;
    
    await sessionManagerService.deleteSession(sessionId);
    
    res.json({
      success: true,
      message: 'Session deleted successfully',
    });
  }
}

module.exports = new AudioController();