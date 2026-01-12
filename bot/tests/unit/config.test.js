describe('Config', () => {
  let originalEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
    jest.resetModules();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('should load config with environment variables', () => {
    process.env.NODE_ENV = 'production';
    process.env.PORT = '8080';
    process.env.DISCORD_BOT_TOKEN = 'test_token';
    process.env.CORS_ORIGIN = 'https://example.com';
    process.env.LOG_LEVEL = 'warn';

    const config = require('../../src/config');

    expect(config.env).toBe('production');
    expect(config.port).toBe(8080);
    expect(config.discord.botToken).toBe('test_token');
    expect(config.corsOrigin).toBe('https://example.com');
    expect(config.logging.level).toBe('warn');
  });

  it('should use default values when not provided', () => {
    process.env.DISCORD_BOT_TOKEN = 'test_token';
    delete process.env.NODE_ENV;
    delete process.env.PORT;

    const config = require('../../src/config');

    expect(config.env).toBe('development');
    expect(config.port).toBe(3000);
    expect(config.corsOrigin).toBe('*');
  });

  it('should throw error when DISCORD_BOT_TOKEN is missing', () => {
    delete process.env.DISCORD_BOT_TOKEN;

    expect(() => {
      require('../../src/config');
    }).toThrow(/DISCORD_BOT_TOKEN/);
  });

  it('should validate NODE_ENV values', () => {
    process.env.NODE_ENV = 'invalid';
    process.env.DISCORD_BOT_TOKEN = 'test_token';

    expect(() => {
      require('../../src/config');
    }).toThrow();
  });

  it('should have voice connection settings', () => {
    process.env.DISCORD_BOT_TOKEN = 'test_token';

    const config = require('../../src/config');

    expect(config.voice).toBeDefined();
    expect(config.voice.connectionTimeout).toBe(30000);
    expect(config.voice.selfDeaf).toBe(false);
    expect(config.voice.selfMute).toBe(true);
  });
});