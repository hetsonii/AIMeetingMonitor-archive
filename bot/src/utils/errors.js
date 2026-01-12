const logger = require('../utils/logger');
const { ApiError, ValidationError } = require('../utils/errors');
const config = require('../config');

/**
 * Not Found Handler
 */
const notFoundHandler = (req, res, next) => {
  const error = new ApiError(404, `Route ${req.originalUrl} not found`);
  next(error);
};

/**
 * Convert errors to ApiError if needed
 */
const errorConverter = (err, req, res, next) => {
  let error = err;

  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || 500;
    const message = error.message || 'Internal Server Error';
    error = new ApiError(statusCode, message, false, err.stack);
  }

  next(error);
};

/**
 * Central Error Handler
 */
const errorHandler = (err, req, res, next) => {
  let { statusCode, message } = err;

  // In production, don't expose error details
  if (config.env === 'production' && !err.isOperational) {
    statusCode = 500;
    message = 'Internal Server Error';
  }

  // Log error
  const logMessage = {
    statusCode,
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
  };

  if (statusCode >= 500) {
    logger.error('Server Error:', logMessage);
  } else {
    logger.warn('Client Error:', logMessage);
  }

  // Build response
  const response = {
    success: false,
    error: {
      message,
      code: err.name || 'ERROR',
    },
  };

  // Add validation details if present
  if (err instanceof ValidationError && err.details) {
    response.error.details = err.details;
  }

  // Include stack trace in development
  if (config.env === 'development') {
    response.error.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

module.exports = {
  notFoundHandler,
  errorConverter,
  errorHandler,
};