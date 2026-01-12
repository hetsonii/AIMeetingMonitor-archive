const path = require('path');
const fs = require('fs').promises;
const logger = require('../utils/logger');

/**
 * Session Manager Service - Handles session metadata and file operations
 */
class SessionManagerService {
  constructor() {
    this.audioDir = path.join(process.cwd(), 'recordings');
  }

  /**
   * Create session directory structure
   */
  async createSessionDirectory(guildName) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const sessionId = `${guildName.replace(/[^a-z0-9]/gi, '_')}_${timestamp}`;
    const sessionDir = path.join(this.audioDir, sessionId);
    await fs.mkdir(sessionDir, { recursive: true });

    return { sessionId, sessionDir };
  }

  /**
   * Create user directory
   */
  async createUserDirectory(sessionDir, userId, username) {
    const userDir = path.join(sessionDir, `${userId}_${username}`);
    await fs.mkdir(userDir, { recursive: true });
    return userDir;
  }

  /**
   * Save session metadata
   */
  async saveSessionMetadata(sessionDir, metadata) {
    const metadataPath = path.join(sessionDir, 'session_info.json');
    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));
  }

  /**
   * List all recording sessions
   */
  async listSessions() {
    try {
      const items = await fs.readdir(this.audioDir, { withFileTypes: true });
      const sessionDirs = items.filter(item => item.isDirectory());
      const sessions = [];

      for (const dir of sessionDirs) {
        const metadataPath = path.join(this.audioDir, dir.name, 'session_info.json');
        try {
          const metadataContent = await fs.readFile(metadataPath, 'utf-8');
          const metadata = JSON.parse(metadataContent);
          
          // Keep metadata as is - it's already in the correct format
          sessions.push(metadata);
        } catch (error) {
          logger.warn(`No valid metadata found for session: ${dir.name}`);
        }
      }

      sessions.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
      return sessions;

    } catch (error) {
      logger.error(`Failed to list sessions: ${error.message}`);
      throw new InternalServerError(`Failed to list sessions: ${error.message}`);
    }
  }

  /**
   * Get session details
   */
  async getSession(sessionId) {
    try {
      const sessionDir = path.join(this.audioDir, sessionId);
      const metadataPath = path.join(sessionDir, 'session_info.json');

      try {
        await fs.access(sessionDir);
      } catch {
        throw new NotFoundError(`Session ${sessionId} not found`);
      }

      let metadata = {};
      try {
        const metadataContent = await fs.readFile(metadataPath, 'utf-8');
        metadata = JSON.parse(metadataContent);
      } catch (error) {
        logger.warn(`No metadata found for session ${sessionId}`);
      }

      const items = await fs.readdir(sessionDir, { withFileTypes: true });
      const userDirs = items.filter(item => item.isDirectory());
      const files = items.filter(item => item.isFile() && !item.name.endsWith('.json'));

      // Check if this is a combined recording
      const hasCombinedRecording = files.some(f => f.name === 'combined_recording.mp3');

      let users = [];
      let structure = '';

      if (hasCombinedRecording) {
        // Combined recording structure
        structure = 'Single combined recording with all users';
        
        // Return combined file info
        users = [{
          type: 'combined',
          directory: null,
          files: files.map(file => ({
            name: file.name,
            path: `/api/audio/sessions/${sessionId}/files/${file.name}`,
          })),
          fileCount: files.length,
        }];

      } else {
        // Separate user recordings
        structure = 'One folder per user with individual recordings';
        
        for (const userDir of userDirs) {
          const userDirPath = path.join(sessionDir, userDir.name);
          const userFiles = await fs.readdir(userDirPath);
          
          const parts = userDir.name.split('_');
          const userId = parts[0];
          const username = parts.slice(1).join('_');
          
          users.push({
            type: 'separate',
            userId,
            username,
            directory: userDir.name,
            files: userFiles.map(file => ({
              name: file,
              path: `/api/audio/sessions/${sessionId}/users/${userDir.name}/files/${file}`,
            })),
            fileCount: userFiles.length,
          });
        }
      }

      return {
        ...metadata,
        recordingType: hasCombinedRecording ? 'combined' : 'separate',
        users,
        totalUsers: hasCombinedRecording ? metadata.userCount || 0 : users.length,
        structure,
      };

    } catch (error) {
      logger.error(`Failed to get session: ${error.message}`);
      
      if (error.name === 'NotFoundError') {
        throw error;
      }
      
      throw new InternalServerError(`Failed to get session: ${error.message}`);
    }
  }

  /**
   * Delete a recording session
   */
  async deleteSession(sessionId) {
    try {
      const sessionDir = path.join(this.audioDir, sessionId);

      try {
        await fs.access(sessionDir);
      } catch {
        const error = new Error(`Session ${sessionId} not found`);
        error.statusCode = 404;
        error.name = 'NotFoundError';
        throw error;
      }

      await fs.rm(sessionDir, { recursive: true, force: true });
      logger.info(`Deleted session: ${sessionId}`);

    } catch (error) {
      logger.error(`Failed to delete session: ${error.message}`);
      
      if (error.statusCode && error.statusCode < 500) {
        throw error;
      }
      
      const serverError = new Error(`Failed to delete session: ${error.message}`);
      serverError.statusCode = 500;
      serverError.name = 'InternalServerError';
      throw serverError;
    }
  }

  /**
   * Format duration helper
   */
  formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  }
}

module.exports = new SessionManagerService();