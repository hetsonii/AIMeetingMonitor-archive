const { getVoiceConnection, EndBehaviorType } = require('@discordjs/voice');
const path = require('path');
const logger = require('../utils/logger');
const discordService = require('./discord.service');
const analyticsService = require('./analytics.service');
const audioProcessorService = require('./audio-processor.service');
const sessionManagerService = require('./session-manager.service');

/**
 * Audio Service - Orchestrates audio recording
 */
class AudioService {
  constructor() {
    this.recordings = new Map();
  }

  /**
   * Start recording audio
   */
  async startRecording(guildId, options = {}) {
    try {
      if (this.recordings.has(guildId)) {
        const error = new Error('Already recording in this guild');
        error.statusCode = 400;
        error.name = 'BadRequestError';
        throw error;
      }

      const connection = getVoiceConnection(guildId);
      if (!connection) {
        const error = new Error('Bot is not connected to a voice channel in this guild. Please join a voice channel first.');
        error.statusCode = 400;
        error.name = 'BadRequestError';
        throw error;
      }

      const guild = discordService.getGuild(guildId);
      if (!guild) {
        const error = new Error(`Guild with ID ${guildId} not found`);
        error.statusCode = 404;
        error.name = 'NotFoundError';
        throw error;
      }

      const { sessionId, sessionDir } = await sessionManagerService.createSessionDirectory(guild.name);

      const session = {
        guildId,
        guildName: guild.name,
        sessionId,
        sessionDir,
        startTime: new Date(),
        userStreams: new Map(),
        activeSubscriptions: new Map(),
        analytics: {
          totalSpeakingTime: 0,
          users: new Map(),
        },
        processingStatus: {
          isProcessing: false,
          progress: 0,
          stage: 'recording',
          message: 'Recording in progress',
        },
        options: {
          format: 'mp3',
          saveSeparateUsers: options.saveSeparateUsers !== false,
          ...options,
        },
      };

      const receiver = connection.receiver;
      receiver.speaking.on('start', (userId) => {
        this._handleUserSpeaking(session, userId, receiver);
      });

      this.recordings.set(guildId, session);
      logger.info(`Started recording in guild: ${guild.name}, session: ${sessionId}`);

      return {
        sessionId,
        guildId,
        guildName: guild.name,
        startTime: session.startTime,
        recordingDir: sessionDir,
        options: session.options,
      };

    } catch (error) {
      logger.error(`Failed to start recording: ${error.message}`);
      
      if (error.statusCode && error.statusCode < 500) {
        throw error;
      }
      
      const serverError = new Error(`Failed to start recording: ${error.message}`);
      serverError.statusCode = 500;
      serverError.name = 'InternalServerError';
      throw serverError;
    }
  }

  /**
   * Stop recording audio
   */
  async stopRecording(guildId) {
    try {
      const session = this.recordings.get(guildId);
      
      if (!session) {
        throw new NotFoundError('No active recording session in this guild');
      }

      session.processingStatus = {
        isProcessing: true,
        progress: 10,
        stage: 'stopping',
        message: 'Stopping audio streams...',
      };

      logger.info('Stopping recording and processing audio...');

      // Close all user streams
      let completed = 0;
      const total = session.userStreams.size;

      for (const [userId] of session.userStreams.entries()) {
        await this._cleanupUserStream(session, userId);
        completed++;
        session.processingStatus.progress = 10 + Math.floor((completed / total) * 30);
      }

      session.processingStatus.stage = 'finalizing';
      session.processingStatus.message = 'Finalizing audio files...';
      session.processingStatus.progress = 50;

      // Close combined recording if exists
      if (session.combinedRecording && session.combinedRecording.ffmpeg) {
        await audioProcessorService.closeCombinedFFmpeg(session.combinedRecording.ffmpeg);
      } else {
        await new Promise(resolve => setTimeout(resolve, 3000));
      }

      session.processingStatus.progress = 80;

      // Destroy active subscriptions
      if (session.activeSubscriptions) {
        for (const [userId, subscription] of session.activeSubscriptions.entries()) {
          if (subscription && !subscription.destroyed) {
            subscription.destroy();
          }
        }
      }

      const endTime = new Date();
      const duration = Math.floor((endTime - session.startTime) / 1000);

      session.processingStatus.progress = 90;
      session.processingStatus.stage = 'saving-metadata';
      session.processingStatus.message = 'Saving session metadata...';

      // Calculate analytics
      const sessionDuration = (new Date() - session.startTime) / 1000;
      const analyticsData = analyticsService.calculateSessionAnalytics(session, sessionDuration);

      // Generate metadata
      const metadata = {
        sessionId: session.sessionId,
        guildId: session.guildId,
        guildName: session.guildName,
        startTime: session.startTime,
        endTime,
        duration,
        durationFormatted: sessionManagerService.formatDuration(duration),
        userCount: session.userStreams.size,
        users: Array.from(session.userStreams.entries()).map(([userId, info]) => {
          if (session.options.saveSeparateUsers) {
            // Separate recording
            return {
              userId,
              username: info.username,
              directory: `${userId}_${info.username}`,
              fileName: info.fileName || `${info.username}_recording.mp3`,
              bytesProcessed: info.bytesProcessed || 0,
            };
          } else {
            // Combined recording - no directory or fileName in user objects
            return {
              userId,
              username: info.username,
              bytesProcessed: info.bytesProcessed || 0,
            };
          }
        }),
        options: session.options,
      };

      // Add fileName only for combined recordings at the top level
      if (!session.options.saveSeparateUsers) {
        metadata.fileName = 'combined_recording.mp3';
      }

      // Save metadata and analytics
      await sessionManagerService.saveSessionMetadata(session.sessionDir, metadata);
      await analyticsService.saveAnalytics(session.sessionDir, analyticsData);

      session.processingStatus.progress = 100;
      session.processingStatus.isProcessing = false;
      session.processingStatus.stage = 'complete';
      session.processingStatus.message = 'Recording complete';

      this.recordings.delete(guildId);
      logger.info(`Stopped recording in guild: ${session.guildName}, duration: ${duration}s`);

      return {
        ...metadata,
        analytics: analyticsData,
      };

    } catch (error) {
      logger.error(`Failed to stop recording: ${error.message}`);
      
      if (error.name === 'NotFoundError') {
        throw error;
      }
      
      throw new InternalServerError(`Failed to stop recording: ${error.message}`);
    }
  }

  /**
   * Get recording status
   */
  getRecordingStatus(guildId) {
    const session = this.recordings.get(guildId);
    
    if (!session) {
      return null;
    }

    const now = new Date();
    const duration = Math.floor((now - session.startTime) / 1000);

    return {
      sessionId: session.sessionId,
      guildId: session.guildId,
      guildName: session.guildName,
      startTime: session.startTime,
      duration,
      durationFormatted: sessionManagerService.formatDuration(duration),
      userCount: session.userStreams.size,
      isRecording: true,
      users: Array.from(session.userStreams.entries()).map(([userId, info]) => ({
        userId,
        username: info.username,
        directory: info.isCombined ? 'combined' : `${userId}_${info.username}`,
        recording: !info.ffmpeg || !info.ffmpeg.killed,
      })),
      processing: session.processingStatus,
    };
  }

  /**
   * Get all active recordings
   */
  getAllRecordings() {
    return Array.from(this.recordings.values()).map(session => ({
      sessionId: session.sessionId,
      guildId: session.guildId,
      guildName: session.guildName,
      startTime: session.startTime,
      duration: Math.floor((new Date() - session.startTime) / 1000),
      userCount: session.userStreams.size,
    }));
  }

  /**
   * Handle user speaking (delegates to separate or combined recording)
   * @private
   */
  _handleUserSpeaking(session, userId, receiver) {
    if (!session.options.saveSeparateUsers) {
      this._handleCombinedRecording(session, userId, receiver);
    } else {
      this._handleSeparateRecording(session, userId, receiver);
    }
  }

  /**
   * Handle separate user recording
   * @private
   */
  _handleSeparateRecording(session, userId, receiver) {
    if (session.userStreams.has(userId)) {
      return;
    }

    const guild = discordService.getGuild(session.guildId);
    guild.members.fetch(userId).then(async (member) => {
      const username = member.user.username.replace(/[^a-z0-9]/gi, '_');
      logger.info(`User started speaking: ${username} in ${guild.name}`);

      const userDir = await sessionManagerService.createUserDirectory(session.sessionDir, userId, username);
      const fileName = `${username}_recording.mp3`;
      const filePath = path.join(userDir, fileName);

      const opusStream = receiver.subscribe(userId, {
        end: { behavior: EndBehaviorType.Manual },
      });

      const decoder = audioProcessorService.createDecoder();
      const ffmpeg = audioProcessorService.createFFmpegProcess(filePath);

      audioProcessorService.setupSeparateRecording(opusStream, decoder, ffmpeg, username);

      session.activeSubscriptions.set(userId, opusStream);

      let bytesProcessed = 0;
      let audioChunks = 0;
      let lastChunkTime = Date.now();

      const userAnalytics = analyticsService.createUserAnalytics(userId, username);
      session.analytics.users.set(userId, userAnalytics);

      decoder.on('data', (chunk) => {
        bytesProcessed += chunk.length;
        audioChunks++;
        
        const now = Date.now();
        const timeDiff = now - lastChunkTime;
        lastChunkTime = now;

        analyticsService.updateUserAnalytics(userAnalytics, chunk, timeDiff);
      });

      session.userStreams.set(userId, {
        userId,
        username,
        fileName,
        filePath,
        userDir,
        ffmpeg,
        decoder,
        opusStream,
        startTime: new Date(),
        bytesProcessed: 0,
      });

      ffmpeg.on('close', (code) => {
        const streamInfo = session.userStreams.get(userId);
        streamInfo.bytesProcessed = bytesProcessed;
        
        analyticsService.finalizeUserAnalytics(userAnalytics, bytesProcessed, audioChunks);
        session.analytics.totalSpeakingTime += userAnalytics.speakingDuration;
        
        if (code === 0 && bytesProcessed > 0) {
          logger.info(`✅ Successfully created MP3 for ${username}: ${fileName}`);
        }
      });

    }).catch(err => {
      logger.error(`Failed to fetch member ${userId}:`, err);
    });
  }

  /**
   * Handle combined recording
   * @private
   */
  _handleCombinedRecording(session, userId, receiver) {
    if (!session.combinedRecording) {
      const fileName = 'combined_recording.mp3';
      const filePath = path.join(session.sessionDir, fileName);
      const ffmpeg = audioProcessorService.createFFmpegProcess(filePath);

      session.combinedRecording = {
        fileName,
        filePath,
        ffmpeg,
        pcmStream: ffmpeg.stdin,
        activeUsers: new Set(),
      };

      logger.info('Started combined recording (all users in one file)');
    }

    if (session.combinedRecording.activeUsers.has(userId)) {
      return;
    }

    session.combinedRecording.activeUsers.add(userId);

    const guild = discordService.getGuild(session.guildId);
    guild.members.fetch(userId).then((member) => {
      const username = member.user.username.replace(/[^a-z0-9]/gi, '_');
      logger.info(`User joined combined recording: ${username}`);

      const opusStream = receiver.subscribe(userId, {
        end: { behavior: EndBehaviorType.Manual },
      });

      const decoder = audioProcessorService.createDecoder();
      audioProcessorService.setupCombinedRecording(opusStream, decoder, session.combinedRecording.pcmStream, username);

      session.activeSubscriptions.set(userId, opusStream);

      let lastChunkTime = Date.now();
      const userAnalytics = analyticsService.createUserAnalytics(userId, username);
      session.analytics.users.set(userId, userAnalytics);

      decoder.on('data', (chunk) => {
        const now = Date.now();
        const timeDiff = now - lastChunkTime;
        lastChunkTime = now;

        analyticsService.updateUserAnalytics(userAnalytics, chunk, timeDiff);
      });

      session.userStreams.set(userId, {
        userId,
        username,
        isCombined: true,
        decoder,
        opusStream,
        startTime: new Date(),
      });

    }).catch(err => {
      logger.error(`Failed to fetch member ${userId}:`, err);
    });
  }

  /**
   * Cleanup user stream
   * @private
   */
  async _cleanupUserStream(session, userId) {
    const streamInfo = session.userStreams.get(userId);
    
    if (!streamInfo) {
      return;
    }

    if (streamInfo.isCombined) {
      audioProcessorService.cleanupCombinedStream(streamInfo);
      if (session.combinedRecording) {
        session.combinedRecording.activeUsers.delete(userId);
      }
    } else {
      await audioProcessorService.cleanupSeparateStream(streamInfo);
    }
    
    const subscription = session.activeSubscriptions.get(userId);
    if (subscription && !subscription.destroyed) {
      subscription.destroy();
    }
  }
}

module.exports = new AudioService();