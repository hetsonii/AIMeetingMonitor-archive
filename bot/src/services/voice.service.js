const {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
  entersState,
} = require('@discordjs/voice');
const config = require('../config');
const logger = require('../utils/logger');
const discordService = require('./discord.service');

/**
 * Voice Service - Manages voice channel connections
 */
class VoiceService {
  /**
   * Join a voice channel
   * @param {string} guildId - Discord guild ID
   * @param {string} channelId - Voice channel ID
   * @returns {Promise<Object>} Connection information
   */
  async joinChannel(guildId, channelId) {
    try {
      const guild = discordService.getGuild(guildId);
      
      if (!guild) {
        const error = new Error(`Guild with ID ${guildId} not found`);
        error.statusCode = 404;
        error.name = 'NotFoundError';
        throw error;
      }

      const channel = guild.channels.cache.get(channelId);

      if (!channel) {
        const error = new Error(`Channel with ID ${channelId} not found in guild ${guild.name}`);
        error.statusCode = 404;
        error.name = 'NotFoundError';
        throw error;
      }

      // Check if it's a voice channel (type 2 = GUILD_VOICE)
      if (channel.type !== 2) {
        const error = new Error(`Channel ${channel.name} is not a voice channel`);
        error.statusCode = 400;
        error.name = 'BadRequestError';
        throw error;
      }

      // Check if bot has permissions to join
      const permissions = channel.permissionsFor(guild.members.me);
      if (!permissions.has('Connect')) {
        const error = new Error(`Bot does not have permission to connect to ${channel.name}`);
        error.statusCode = 400;
        error.name = 'BadRequestError';
        throw error;
      }

      // Check if already connected
      const existingConnection = getVoiceConnection(guildId);
      if (existingConnection) {
        logger.info(`Already connected to guild ${guild.name}, destroying old connection`);
        existingConnection.destroy();
      }

      // Create voice connection
      const connection = joinVoiceChannel({
        channelId: channel.id,
        guildId: guild.id,
        adapterCreator: guild.voiceAdapterCreator,
        selfDeaf: config.voice.selfDeaf,
        selfMute: config.voice.selfMute,
      });

      // Set up connection state handlers
      this._setupConnectionHandlers(connection, guild.name, channel.name);

      // Wait for connection to be ready
      await entersState(
        connection,
        VoiceConnectionStatus.Ready,
        config.voice.connectionTimeout
      );

      logger.info(`Successfully joined voice channel: ${channel.name} in guild: ${guild.name}`);

      return {
        channelId: channel.id,
        channelName: channel.name,
        guildId: guild.id,
        guildName: guild.name,
        status: connection.state.status,
      };

    } catch (error) {
      logger.error(`Failed to join voice channel: ${error.message}`);
      
      if (error.statusCode && error.statusCode < 500) {
        throw error;
      }
      
      const serverError = new Error(`Failed to join voice channel: ${error.message}`);
      serverError.statusCode = 500;
      serverError.name = 'InternalServerError';
      throw serverError;
    }
  }

  /**
   * Leave a voice channel
   * @param {string} guildId - Discord guild ID
   * @returns {Object} Result
   */
  leaveChannel(guildId) {
    try {
      const connection = getVoiceConnection(guildId);

      if (!connection) {
        const error = new Error(`Bot is not connected to a voice channel in guild ${guildId}`);
        error.statusCode = 404;
        error.name = 'NotFoundError';
        throw error;
      }

      const guild = discordService.getGuild(guildId);
      const guildName = guild ? guild.name : guildId;

      connection.destroy();
      logger.info(`Left voice channel in guild: ${guildName}`);

      return {
        guildId,
        guildName,
      };

    } catch (error) {
      logger.error(`Failed to leave voice channel: ${error.message}`);
      
      if (error.statusCode && error.statusCode < 500) {
        throw error;
      }
      
      const serverError = new Error(`Failed to leave voice channel: ${error.message}`);
      serverError.statusCode = 500;
      serverError.name = 'InternalServerError';
      throw serverError;
    }
  }

  /**
   * Get all active voice connections
   * @returns {Array} List of active connections
   */
  getActiveConnections() {
    try {
      const guilds = discordService.getAllGuilds();
      
      const connections = guilds
        .filter(guild => getVoiceConnection(guild.id))
        .map(guild => {
          const connection = getVoiceConnection(guild.id);
          return {
            guildId: guild.id,
            guildName: guild.name,
            status: connection.state.status,
          };
        });

      return connections;

    } catch (error) {
      logger.error(`Failed to get active connections: ${error.message}`);
      const serverError = new Error(`Failed to get active connections: ${error.message}`);
      serverError.statusCode = 500;
      serverError.name = 'InternalServerError';
      throw serverError;
    }
  }

  /**
   * Setup connection event handlers
   * @private
   */
  _setupConnectionHandlers(connection, guildName, channelName) {
    connection.on(VoiceConnectionStatus.Ready, () => {
      logger.info(`Voice connection ready: ${channelName} in ${guildName}`);
    });

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      logger.warn(`Voice connection disconnected: ${channelName} in ${guildName}`);
      
      try {
        // Try to reconnect within 5 seconds
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5000),
        ]);
      } catch (error) {
        // Failed to reconnect, destroy connection
        logger.error(`Failed to reconnect: ${channelName} in ${guildName}`);
        connection.destroy();
      }
    });

    connection.on(VoiceConnectionStatus.Destroyed, () => {
      logger.info(`Voice connection destroyed: ${channelName} in ${guildName}`);
    });

    connection.on('error', (error) => {
      logger.error(`Voice connection error in ${guildName}:`, error);
    });
  }
}

// Export singleton instance
module.exports = new VoiceService();