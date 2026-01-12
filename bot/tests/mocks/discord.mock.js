// Mock Discord.js
const mockUser = {
  id: '123456789',
  username: 'TestBot',
  tag: 'TestBot#1234',
};

const mockMember = {
  user: {
    id: '987654321',
    username: 'TestUser',
  },
};

const mockChannel = {
  id: '111222333',
  name: 'test-channel',
  type: 2, // GUILD_VOICE
  permissionsFor: jest.fn().mockReturnValue({
    has: jest.fn().mockReturnValue(true),
  }),
};

const mockGuild = {
  id: '444555666',
  name: 'Test Guild',
  channels: {
    cache: new Map([['111222333', mockChannel]]),
  },
  members: {
    cache: new Map([['987654321', mockMember]]),
    fetch: jest.fn().mockResolvedValue(mockMember),
    me: {
      permissions: {
        has: jest.fn().mockReturnValue(true),
      },
    },
  },
  voiceAdapterCreator: jest.fn(),
};

const mockClient = {
  user: mockUser,
  guilds: {
    cache: new Map([['444555666', mockGuild]]),
  },
  login: jest.fn().mockResolvedValue('token'),
  on: jest.fn(),
  once: jest.fn(),
  destroy: jest.fn(),
};

// Mock voice connection
const mockVoiceConnection = {
  state: { status: 'ready' },
  receiver: {
    speaking: {
      on: jest.fn(),
    },
    subscribe: jest.fn().mockReturnValue({
      pipe: jest.fn().mockReturnThis(),
      on: jest.fn(),
      destroy: jest.fn(),
      destroyed: false,
    }),
  },
  destroy: jest.fn(),
};

const mockJoinVoiceChannel = jest.fn().mockReturnValue(mockVoiceConnection);
const mockGetVoiceConnection = jest.fn().mockReturnValue(mockVoiceConnection);

const mockEntersState = jest.fn().mockResolvedValue(mockVoiceConnection);

module.exports = {
  mockUser,
  mockMember,
  mockChannel,
  mockGuild,
  mockClient,
  mockVoiceConnection,
  mockJoinVoiceChannel,
  mockGetVoiceConnection,
  mockEntersState,
};