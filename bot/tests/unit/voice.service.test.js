const {
  mockGuild,
  mockChannel,
  mockVoiceConnection,
  mockJoinVoiceChannel,
  mockGetVoiceConnection,
  mockEntersState,
} = require('../mocks/discord.mock');

// Mock dependencies
jest.mock('@discordjs/voice', () => ({
  joinVoiceChannel: mockJoinVoiceChannel,
  getVoiceConnection: mockGetVoiceConnection,
  VoiceConnectionStatus: {
    Ready: 'ready',
    Disconnected: 'disconnected',
  },
  entersState: mockEntersState,
}));

jest.mock('../../src/services/discord.service', () => ({
  getGuild: jest.fn(),
  getAllGuilds: jest.fn(),
}));

const voiceService = require('../../src/services/voice.service');
const discordService = require('../../src/services/discord.service');

describe('Voice Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    discordService.getGuild.mockReturnValue(mockGuild);
    discordService.getAllGuilds.mockReturnValue([mockGuild]);
    mockGetVoiceConnection.mockReturnValue(null);
  });

  describe('joinChannel', () => {
    it('should join voice channel successfully', async () => {
      const result = await voiceService.joinChannel('444555666', '111222333');

      expect(result).toEqual({
        channelId: '111222333',
        channelName: 'test-channel',
        guildId: '444555666',
        guildName: 'Test Guild',
        status: 'ready',
      });
      expect(mockJoinVoiceChannel).toHaveBeenCalled();
      expect(mockEntersState).toHaveBeenCalled();
    });

    it('should throw error when guild not found', async () => {
      discordService.getGuild.mockReturnValue(null);

      await expect(voiceService.joinChannel('999999', '111222333'))
        .rejects.toThrow('Guild with ID 999999 not found');
    });

    it('should throw error when channel not found', async () => {
      mockGuild.channels.cache.get = jest.fn().mockReturnValue(null);

      await expect(voiceService.joinChannel('444555666', '999999'))
        .rejects.toThrow('not found');
    });

    it('should throw error when not a voice channel', async () => {
      const textChannel = { ...mockChannel, type: 0 };
      mockGuild.channels.cache.get = jest.fn().mockReturnValue(textChannel);

      await expect(voiceService.joinChannel('444555666', '111222333'))
        .rejects.toThrow('not a voice channel');
    });

    it('should destroy existing connection before joining new one', async () => {
      const existingConnection = {
        destroy: jest.fn(),
      };
      mockGetVoiceConnection.mockReturnValue(existingConnection);

      await voiceService.joinChannel('444555666', '111222333');

      expect(existingConnection.destroy).toHaveBeenCalled();
    });
  });

  describe('leaveChannel', () => {
    it('should leave voice channel successfully', () => {
      mockGetVoiceConnection.mockReturnValue(mockVoiceConnection);

      const result = voiceService.leaveChannel('444555666');

      expect(result.guildId).toBe('444555666');
      expect(mockVoiceConnection.destroy).toHaveBeenCalled();
    });

    it('should throw error when not in voice channel', () => {
      mockGetVoiceConnection.mockReturnValue(null);

      expect(() => voiceService.leaveChannel('444555666'))
        .toThrow('not connected');
    });
  });

  describe('getActiveConnections', () => {
    it('should return active connections', () => {
      mockGetVoiceConnection.mockReturnValue(mockVoiceConnection);

      const connections = voiceService.getActiveConnections();

      expect(connections).toHaveLength(1);
      expect(connections[0].guildId).toBe('444555666');
      expect(connections[0].guildName).toBe('Test Guild');
    });

    it('should return empty array when no connections', () => {
      mockGetVoiceConnection.mockReturnValue(null);

      const connections = voiceService.getActiveConnections();

      expect(connections).toHaveLength(0);
    });
  });
});