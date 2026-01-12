// Global test setup
process.env.NODE_ENV = 'test';
process.env.DISCORD_BOT_TOKEN = 'test_bot_token_123456789';
process.env.PORT = '3001';
process.env.LOG_LEVEL = 'error';

// Mock environment variables before requiring any modules
jest.setTimeout(10000);

// Global mocks
global.console = {
  ...console,
  error: jest.fn(),
  warn: jest.fn(),
  log: jest.fn(),
};

// Clean up after each test
afterEach(() => {
  jest.clearAllMocks();
});