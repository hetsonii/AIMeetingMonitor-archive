const { Client, GatewayIntentBits } = require('discord.js');
const config = require('../config');
const logger = require('../utils/logger');

/**
 * Discord Service - Manages Discord client lifecycle and state
 */
class DiscordService {
  constructor() {
    this.client = null;
    this.isReady = false;
    this.initializePromise = null;
  }

  /**
   * Initialize Discord client
   */
  async initialize() {
    // Prevent multiple initializations
    if (this.initializePromise) {
      return this.initializePromise;
    }

    this.initializePromise = new Promise((resolve, reject) => {
      try {
        this.client = new Client({
          intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildVoiceStates,
            GatewayIntentBits.GuildMessages,
          ],
        });

        // Ready event
        this.client.once('ready', () => {
          this.isReady = true;
          logger.info(`Discord bot ready as ${this.client.user.tag}`);
          logger.info(`Connected to ${this.client.guilds.cache.size} guilds`);
          resolve();
        });

        // Error event
        this.client.on('error', (error) => {
          logger.error('Discord client error:', error);
        });

        // Warning event
        this.client.on('warn', (warning) => {
          logger.warn('Discord client warning:', warning);
        });

        // Disconnect event
        this.client.on('shardDisconnect', (event) => {
          logger.warn('Discord client disconnected:', event);
        });

        // Reconnecting event
        this.client.on('shardReconnecting', () => {
          logger.info('Discord client reconnecting...');
        });

        // Login to Discord
        this.client.login(config.discord.botToken).catch(reject);

      } catch (error) {
        logger.error('Failed to initialize Discord client:', error);
        reject(error);
      }
    });

    return this.initializePromise;
  }

  /**
   * Get Discord client instance
   */
  getClient() {
    if (!this.isReady) {
      const error = new Error('Discord bot is not ready yet');
      error.statusCode = 503;
      error.name = 'ServiceUnavailableError';
      throw error;
    }
    return this.client;
  }

  /**
   * Check if bot is ready
   */
  isClientReady() {
    return this.isReady && this.client !== null;
  }

  /**
   * Get bot information
   */
  getBotInfo() {
    if (!this.isClientReady()) {
      return {
        ready: false,
        username: null,
        tag: null,
        guilds: 0,
      };
    }

    return {
      ready: true,
      username: this.client.user.username,
      tag: this.client.user.tag,
      id: this.client.user.id,
      guilds: this.client.guilds.cache.size,
    };
  }

  /**
   * Get guild by ID
   */
  getGuild(guildId) {
    const client = this.getClient();
    return client.guilds.cache.get(guildId);
  }

  /**
   * Get all guilds
   */
  getAllGuilds() {
    const client = this.getClient();
    return Array.from(client.guilds.cache.values());
  }

  /**
   * Shutdown Discord client
   */
  async shutdown() {
    if (this.client) {
      logger.info('Destroying Discord client...');
      this.isReady = false;
      this.client.destroy();
      this.client = null;
      this.initializePromise = null;
    }
  }
}

// Export singleton instance
module.exports = new DiscordService();