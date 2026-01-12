const {
  joinVoiceSchema,
  leaveVoiceSchema,
} = require('../../src/validators/voice.validator');

const {
  startRecordingSchema,
  stopRecordingSchema,
  sessionIdSchema,
} = require('../../src/validators/audio.validator');

describe('Validators', () => {
  describe('Voice Validators', () => {
    describe('joinVoiceSchema', () => {
      it('should validate correct data', () => {
        const data = {
          guildId: '1234567890123456789',
          channelId: '9876543210987654321',
        };

        const { error, value } = joinVoiceSchema.validate(data);

        expect(error).toBeUndefined();
        expect(value).toEqual(data);
      });

      it('should reject invalid guildId format', () => {
        const data = {
          guildId: 'invalid',
          channelId: '9876543210987654321',
        };

        const { error } = joinVoiceSchema.validate(data);

        expect(error).toBeDefined();
        expect(error.details[0].message).toContain('valid Discord ID');
      });

      it('should reject missing channelId', () => {
        const data = {
          guildId: '1234567890123456789',
        };

        const { error } = joinVoiceSchema.validate(data);

        expect(error).toBeDefined();
      });

      it('should reject short Discord IDs', () => {
        const data = {
          guildId: '1234567890', // Too short
          channelId: '9876543210987654321',
        };

        const { error } = joinVoiceSchema.validate(data);

        expect(error).toBeDefined();
      });

      it('should reject long Discord IDs', () => {
        const data = {
          guildId: '12345678901234567890', // Too long (20 digits)
          channelId: '9876543210987654321',
        };

        const { error } = joinVoiceSchema.validate(data);

        expect(error).toBeDefined();
      });
    });

    describe('leaveVoiceSchema', () => {
      it('should validate correct data', () => {
        const data = { guildId: '1234567890123456789' };

        const { error, value } = leaveVoiceSchema.validate(data);

        expect(error).toBeUndefined();
        expect(value).toEqual(data);
      });

      it('should reject missing guildId', () => {
        const { error } = leaveVoiceSchema.validate({});

        expect(error).toBeDefined();
      });
    });
  });

  describe('Audio Validators', () => {
    describe('startRecordingSchema', () => {
      it('should validate with all fields', () => {
        const data = {
          guildId: '1234567890123456789',
          saveSeparateUsers: true,
        };

        const { error, value } = startRecordingSchema.validate(data);

        expect(error).toBeUndefined();
        expect(value.saveSeparateUsers).toBe(true);
      });

      it('should use default saveSeparateUsers value', () => {
        const data = {
          guildId: '1234567890123456789',
        };

        const { error, value } = startRecordingSchema.validate(data);

        expect(error).toBeUndefined();
        expect(value.saveSeparateUsers).toBe(true);
      });

      it('should accept false for saveSeparateUsers', () => {
        const data = {
          guildId: '1234567890123456789',
          saveSeparateUsers: false,
        };

        const { error, value } = startRecordingSchema.validate(data);

        expect(error).toBeUndefined();
        expect(value.saveSeparateUsers).toBe(false);
      });
    });

    describe('stopRecordingSchema', () => {
      it('should validate correct data', () => {
        const data = { guildId: '1234567890123456789' };

        const { error } = stopRecordingSchema.validate(data);

        expect(error).toBeUndefined();
      });
    });

    describe('sessionIdSchema', () => {
      it('should validate session ID', () => {
        const data = { sessionId: 'TestGuild_2025-11-08T00-00-00' };

        const { error } = sessionIdSchema.validate(data);

        expect(error).toBeUndefined();
      });

      it('should reject missing sessionId', () => {
        const { error } = sessionIdSchema.validate({});

        expect(error).toBeDefined();
      });
    });
  });
});