const express = require('express');
const audioController = require('../controllers/audio.controller');
const asyncHandler = require('../middleware/async.middleware');
const validate = require('../middleware/validator.middleware');
const {
  startRecordingSchema,
  stopRecordingSchema,
  sessionIdSchema,
  fileDownloadSchema,
} = require('../validators/audio.validator');

const router = express.Router();

/**
 * @route   POST /api/audio/start
 * @desc    Start recording audio from voice channel
 * @access  Public
 */
router.post(
  '/start',
  validate(startRecordingSchema),
  asyncHandler(audioController.startRecording.bind(audioController))
);

/**
 * @route   POST /api/audio/stop
 * @desc    Stop recording audio
 * @access  Public
 */
router.post(
  '/stop',
  validate(stopRecordingSchema),
  asyncHandler(audioController.stopRecording.bind(audioController))
);

/**
 * @route   GET /api/audio/status/:guildId
 * @desc    Get recording status for a guild
 * @access  Public
 */
router.get(
  '/status/:guildId',
  asyncHandler(audioController.getStatus.bind(audioController))
);

/**
 * @route   GET /api/audio/recordings
 * @desc    Get all active recordings
 * @access  Public
 */
router.get(
  '/recordings',
  asyncHandler(audioController.getAllRecordings.bind(audioController))
);

/**
 * @route   GET /api/audio/sessions
 * @desc    List all recording sessions
 * @access  Public
 */
router.get(
  '/sessions',
  asyncHandler(audioController.listSessions.bind(audioController))
);

/**
 * @route   GET /api/audio/sessions/:sessionId
 * @desc    Get session details
 * @access  Public
 */
router.get(
  '/sessions/:sessionId',
  validate(sessionIdSchema, 'params'),
  asyncHandler(audioController.getSession.bind(audioController))
);

/**
 * @route   GET /api/audio/sessions/:sessionId/analytics
 * @desc    Get session analytics
 * @access  Public
 */
router.get(
  '/sessions/:sessionId/analytics',
  validate(sessionIdSchema, 'params'),
  asyncHandler(audioController.getSessionAnalytics.bind(audioController))
);

/**
 * @route   GET /api/audio/sessions/:sessionId/download
 * @desc    Download combined recording (only sessionId needed)
 * @access  Public
 */
router.get(
  '/sessions/:sessionId/download',
  asyncHandler(audioController.downloadCombinedRecording.bind(audioController))
);

/**
 * @route   GET /api/audio/sessions/:sessionId/users/:userDir/files/:fileName
 * @desc    Download audio file from user directory (separate recording)
 * @access  Public
 */
router.get(
  '/sessions/:sessionId/users/:userDir/files/:fileName',
  asyncHandler(audioController.downloadUserFile.bind(audioController))
);

/**
 * @route   GET /api/audio/sessions/:sessionId/files/:fileName
 * @desc    Download combined recording file or session-level files (legacy support)
 * @access  Public
 */
router.get(
  '/sessions/:sessionId/files/:fileName',
  asyncHandler(audioController.downloadCombinedFile.bind(audioController))
);

/**
 * @route   DELETE /api/audio/sessions/:sessionId
 * @desc    Delete a recording session
 * @access  Public
 */
router.delete(
  '/sessions/:sessionId',
  validate(sessionIdSchema, 'params'),
  asyncHandler(audioController.deleteSession.bind(audioController))
);

module.exports = router;