const path = require('path');
const fs = require('fs').promises;
const logger = require('../utils/logger');

/**
 * Analytics Service - Handles all analytics calculations and insights
 */
class AnalyticsService {
  constructor() {
    this.audioDir = path.join(process.cwd(), 'recordings');
  }

  /**
   * Create analytics tracker for a user
   */
  createUserAnalytics(userId, username) {
    return {
      userId,
      username,
      startTime: new Date(),
      totalBytes: 0,
      audioChunks: 0,
      speakingDuration: 0,
      silenceDuration: 0,
      averageChunkSize: 0,
      peakChunkSize: 0,
    };
  }

  /**
   * Update user analytics with chunk data
   */
  updateUserAnalytics(analytics, chunk, timeDiff) {
    analytics.totalBytes += chunk.length;
    analytics.audioChunks++;
    analytics.speakingDuration += timeDiff / 1000;
    
    if (chunk.length > analytics.peakChunkSize) {
      analytics.peakChunkSize = chunk.length;
    }

    // Detect silence (small chunks)
    if (chunk.length < 1000) {
      analytics.silenceDuration += timeDiff / 1000;
    }
  }

  /**
   * Finalize user analytics
   */
  finalizeUserAnalytics(analytics, totalBytes, totalChunks) {
    analytics.endTime = new Date();
    analytics.averageChunkSize = totalChunks > 0 ? totalBytes / totalChunks : 0;
    analytics.actualDuration = (analytics.endTime - analytics.startTime) / 1000;
  }

  /**
   * Calculate comprehensive analytics for the session
   */
  calculateSessionAnalytics(session, sessionDuration) {
    const userAnalytics = [];
    let totalSpeakingTime = 0;
    let totalBytes = 0;
    let totalChunks = 0;

    // Process each user's analytics
    for (const [userId, analytics] of session.analytics.users.entries()) {
      const speakingTimeSeconds = Math.round(analytics.speakingDuration || 0);
      const silenceTimeSeconds = Math.round(analytics.silenceDuration || 0);
      
      totalSpeakingTime += speakingTimeSeconds;
      totalBytes += analytics.totalBytes;
      totalChunks += analytics.audioChunks;

      userAnalytics.push({
        userId,
        username: analytics.username,
        speakingTime: speakingTimeSeconds,
        speakingTimeFormatted: this._formatDuration(speakingTimeSeconds),
        silenceTime: silenceTimeSeconds,
        silenceTimeFormatted: this._formatDuration(silenceTimeSeconds),
        totalBytes: analytics.totalBytes,
        totalBytesFormatted: this._formatBytes(analytics.totalBytes),
        audioChunks: analytics.audioChunks,
        averageChunkSize: Math.round(analytics.averageChunkSize),
        peakChunkSize: analytics.peakChunkSize,
        startTime: analytics.startTime,
        endTime: analytics.endTime,
      });
    }

    // Sort users by speaking time (most to least)
    userAnalytics.sort((a, b) => b.speakingTime - a.speakingTime);

    // Calculate percentages and ranks
    userAnalytics.forEach((user, index) => {
      user.rank = index + 1;
      user.speakingPercentage = totalSpeakingTime > 0 
        ? Math.round((user.speakingTime / totalSpeakingTime) * 100) 
        : 0;
    });

    const averageSpeakingTime = userAnalytics.length > 0 
      ? totalSpeakingTime / userAnalytics.length 
      : 0;

    return {
      generatedAt: new Date().toISOString(),
      session: {
        sessionId: session.sessionId,
        guildName: session.guildName,
        startTime: session.startTime,
        totalDuration: Math.round(sessionDuration),
        totalDurationFormatted: this._formatDuration(Math.round(sessionDuration)),
        participantCount: userAnalytics.length,
      },
      aggregateStats: {
        totalSpeakingTime,
        totalSpeakingTimeFormatted: this._formatDuration(totalSpeakingTime),
        averageSpeakingTimePerUser: Math.round(averageSpeakingTime),
        averageSpeakingTimePerUserFormatted: this._formatDuration(Math.round(averageSpeakingTime)),
        totalBytesProcessed: totalBytes,
        totalBytesProcessedFormatted: this._formatBytes(totalBytes),
        totalAudioChunks: totalChunks,
        averageChunkSize: totalChunks > 0 ? Math.round(totalBytes / totalChunks) : 0,
        speakingCoverage: sessionDuration > 0 
          ? Math.round((totalSpeakingTime / sessionDuration) * 100) 
          : 0,
      },
      userAnalytics,
      insights: this.generateInsights(userAnalytics, totalSpeakingTime, sessionDuration),
    };
  }

  /**
   * Generate insights from analytics
   */
  generateInsights(userAnalytics, totalSpeakingTime, sessionDuration) {
    const insights = [];

    if (userAnalytics.length === 0) {
      insights.push({
        type: 'info',
        message: 'No participants recorded in this session',
      });
      return insights;
    }

    // Most active speaker
    const mostActive = userAnalytics[0];
    insights.push({
      type: 'top_speaker',
      message: `${mostActive.username} was the most active speaker`,
      details: {
        username: mostActive.username,
        speakingTime: mostActive.speakingTimeFormatted,
        percentage: mostActive.speakingPercentage,
      },
    });

    // Least active speaker
    const leastActive = userAnalytics[userAnalytics.length - 1];
    if (userAnalytics.length > 1) {
      insights.push({
        type: 'least_speaker',
        message: `${leastActive.username} spoke the least`,
        details: {
          username: leastActive.username,
          speakingTime: leastActive.speakingTimeFormatted,
          percentage: leastActive.speakingPercentage,
        },
      });
    }

    // Participation balance
    const maxPercentage = mostActive.speakingPercentage;
    const minPercentage = leastActive.speakingPercentage;
    const percentageDiff = maxPercentage - minPercentage;

    if (percentageDiff > 50) {
      insights.push({
        type: 'imbalance',
        message: 'Meeting had unbalanced participation',
        details: {
          difference: `${percentageDiff}% difference between most and least active`,
        },
      });
    } else if (percentageDiff < 20 && userAnalytics.length > 2) {
      insights.push({
        type: 'balanced',
        message: 'Meeting had well-balanced participation',
        details: {
          difference: `Only ${percentageDiff}% difference between participants`,
        },
      });
    }

    // Speaking coverage
    const coverage = Math.round((totalSpeakingTime / sessionDuration) * 100);
    if (coverage < 30) {
      insights.push({
        type: 'low_activity',
        message: 'Low speaking activity detected',
        details: {
          coverage: `${coverage}% of meeting time had active speaking`,
        },
      });
    } else if (coverage > 70) {
      insights.push({
        type: 'high_activity',
        message: 'High speaking activity detected',
        details: {
          coverage: `${coverage}% of meeting time had active speaking`,
        },
      });
    }

    // Dominant speaker warning
    if (maxPercentage > 70 && userAnalytics.length > 2) {
      insights.push({
        type: 'dominance',
        message: 'One participant dominated the conversation',
        details: {
          username: mostActive.username,
          percentage: maxPercentage,
        },
      });
    }

    return insights;
  }

  /**
   * Get session analytics from file
   */
  async getSessionAnalytics(sessionId) {
    try {
      const sessionDir = path.join(this.audioDir, sessionId);
      const analyticsPath = path.join(sessionDir, 'analytics.json');

      try {
        await fs.access(sessionDir);
      } catch {
        throw new NotFoundError(`Session ${sessionId} not found`);
      }

      const analyticsContent = await fs.readFile(analyticsPath, 'utf-8');
      const analytics = JSON.parse(analyticsContent);

      return analytics;

    } catch (error) {
      logger.error(`Failed to get session analytics: ${error.message}`);
      
      if (error.name === 'NotFoundError') {
        throw error;
      }
      
      throw new InternalServerError(`Failed to get session analytics: ${error.message}`);
    }
  }

  /**
   * Save analytics to file
   */
  async saveAnalytics(sessionDir, analyticsData) {
    const analyticsPath = path.join(sessionDir, 'analytics.json');
    await fs.writeFile(analyticsPath, JSON.stringify(analyticsData, null, 2));
  }

  /**
   * Format duration in human readable format
   * @private
   */
  _formatDuration(seconds) {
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

  /**
   * Format bytes in human readable format
   * @private
   */
  _formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }
}

module.exports = new AnalyticsService();