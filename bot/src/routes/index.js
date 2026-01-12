const express = require('express');
const healthRoutes = require('./health.routes');
const voiceRoutes = require('./voice.routes');
const audioRoutes = require('./audio.routes');

const router = express.Router();

// Mount routes
router.use('/health', healthRoutes);
router.use('/voice', voiceRoutes);
router.use('/audio', audioRoutes);

module.exports = router;