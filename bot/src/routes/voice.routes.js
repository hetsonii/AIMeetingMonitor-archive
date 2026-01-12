const express = require('express');
const voiceController = require('../controllers/voice.controller');
const asyncHandler = require('../middleware/async.middleware');
const validate = require('../middleware/validator.middleware');
const { joinVoiceSchema, leaveVoiceSchema } = require('../validators/voice.validator');

const router = express.Router();

/**
 * @route   POST /api/voice/join
 * @desc    Join voice channel
 * @access  Public
 */
router.post(
  '/join',
  validate(joinVoiceSchema),
  asyncHandler(voiceController.joinChannel.bind(voiceController))
);

/**
 * @route   POST /api/voice/leave
 * @desc    Leave voice channel
 * @access  Public
 */
router.post(
  '/leave',
  validate(leaveVoiceSchema),
  asyncHandler(voiceController.leaveChannel.bind(voiceController))
);

/**
 * @route   GET /api/voice/connections
 * @desc    Get active voice connections
 * @access  Public
 */
router.get(
  '/connections',
  asyncHandler(voiceController.getConnections.bind(voiceController))
);

module.exports = router;