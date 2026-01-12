const express = require('express');
const healthController = require('../controllers/health.controller');

const router = express.Router();

/**
 * @route   GET /api/health
 * @desc    Get health status
 * @access  Public
 */
router.get('/', healthController.getHealth.bind(healthController));

module.exports = router;