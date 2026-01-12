const joi = require('joi');

/**
 * Discord ID validation - snowflake format
 */
const discordIdSchema = joi.string()
  .pattern(/^\d{17,19}$/)
  .required()
  .messages({
    'string.pattern.base': 'Must be a valid Discord ID (17-19 digit snowflake)',
    'any.required': 'This field is required',
  });

/**
 * Join voice channel validation schema
 */
const joinVoiceSchema = joi.object({
  guildId: discordIdSchema.label('Guild ID'),
  channelId: discordIdSchema.label('Channel ID'),
});

/**
 * Leave voice channel validation schema
 */
const leaveVoiceSchema = joi.object({
  guildId: discordIdSchema.label('Guild ID'),
});

module.exports = {
  joinVoiceSchema,
  leaveVoiceSchema,
};