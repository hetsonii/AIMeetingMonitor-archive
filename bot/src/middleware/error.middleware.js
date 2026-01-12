const logger = require('../utils/logger');
const config = require('../config');

/**
 * Not Found Handler
 */
const notFoundHandler = (req, res, next) => {
  const error = new Error(`Route ${req.originalUrl} not found`);
  error.statusCode = 404;
  next(error);
};

const errorConverter = (err, req, res, next) => {
  const error = err;

  // Ensure error has statusCode
  if (!error.statusCode) {
    error.statusCode = 500;
  }

  // Ensure error has message
  if (!error.message) {
    error.message = 'Internal Server Error';
  }

  next(error);
};

/**
 * Central Error Handler
 */
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  if (config.env === 'production' && statusCode === 500) {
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
  if (err.details) {
    response.error.details = err.details;
  }

  // Include stack trace in development
  if (config.env === 'development') {
    response.error.stack = err.stack;
  }

  // Ensure we have a valid status code before sending
  const validStatusCode = Number.isInteger(statusCode) && statusCode >= 100 && statusCode < 600 
    ? statusCode
    : 500;

  res.status(validStatusCode).json(response);
};

module.exports = {
  notFoundHandler,
  errorConverter,
  errorHandler,
};