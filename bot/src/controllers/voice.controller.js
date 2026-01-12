const voiceService = require('../services/voice.service');

/**
 * Voice Controller
 */
class VoiceController {
  /**
   * Join voice channel
   * @route POST /api/voice/join
   */
  async joinChannel(req, res) {
    const { guildId, channelId } = req.body;
    
    const result = await voiceService.joinChannel(guildId, channelId);
    
    res.json({
      success: true,
      message: 'Successfully joined voice channel',
      data: result,
    });
  }

  /**
   * Leave voice channel
   * @route POST /api/voice/leave
   */
  async leaveChannel(req, res) {
    const { guildId } = req.body;
    
    const result = voiceService.leaveChannel(guildId);
    
    res.json({
      success: true,
      message: 'Successfully left voice channel',
      data: result,
    });
  }

  /**
   * Get active connections
   * @route GET /api/voice/connections
   */
  async getConnections(req, res) {
    const connections = voiceService.getActiveConnections();
    
    res.json({
      success: true,
      data: {
        count: connections.length,
        connections,
      },
    });
  }
}

module.exports = new VoiceController();