const discordService = require('../services/discord.service');

/**
 * Health Controller
 */
class HealthController {
  /**
   * Get health status
   * @route GET /api/health
   */
  getHealth(req, res) {
    const botInfo = discordService.getBotInfo();
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      bot: botInfo,
    });
  }
}

module.exports = new HealthController();