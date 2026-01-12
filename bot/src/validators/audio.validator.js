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
 * Start recording validation schema
 */
const startRecordingSchema = joi.object({
  guildId: discordIdSchema.label('Guild ID'),
  saveSeparateUsers: joi.boolean()
    .default(true)
    .label('Save Separate Users'),
});

/**
 * Stop recording validation schema
 */
const stopRecordingSchema = joi.object({
  guildId: discordIdSchema.label('Guild ID'),
});

/**
 * Session ID validation schema
 */
const sessionIdSchema = joi.object({
  sessionId: joi.string()
    .required()
    .label('Session ID'),
});

/**
 * File download validation schema
 */
const fileDownloadSchema = joi.object({
  sessionId: joi.string()
    .required()
    .label('Session ID'),
  fileName: joi.string()
    .required()
    .pattern(/^[a-zA-Z0-9_.-]+$/)
    .label('File Name')
    .messages({
      'string.pattern.base': 'File name contains invalid characters',
    }),
});

module.exports = {
  startRecordingSchema,
  stopRecordingSchema,
  sessionIdSchema,
  fileDownloadSchema,
};