const joi = require('joi');

// Define validation schema for environment variables
const envSchema = joi.object({
  NODE_ENV: joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: joi.number().default(3000),
  DISCORD_BOT_TOKEN: joi.string().required(),
  CORS_ORIGIN: joi.string().default('*'),
  LOG_LEVEL: joi.string()
    .valid('error', 'warn', 'info', 'http', 'debug')
    .default('info'),
}).unknown();

// Validate environment variables
const { error, value: envVars } = envSchema.validate(process.env);

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

const config = {
  env: envVars.NODE_ENV,
  port: envVars.PORT,
  discord: {
    botToken: envVars.DISCORD_BOT_TOKEN,
  },
  corsOrigin: envVars.CORS_ORIGIN,
  logging: {
    level: envVars.LOG_LEVEL,
  },
  // Voice connection settings
  voice: {
    connectionTimeout: 30000, // 30 seconds
    selfDeaf: false,
    selfMute: true,
  }
};

module.exports = config;