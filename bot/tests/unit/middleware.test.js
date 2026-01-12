jest.mock('../../src/config', () => ({
  env: 'test',
  logging: {
    level: 'error',
  },
}));

const { errorHandler, notFoundHandler } = require('../../src/middleware/error.middleware');
const asyncHandler = require('../../src/middleware/async.middleware');
const validate = require('../../src/middleware/validator.middleware');
const joi = require('joi');

describe('Middleware Tests', () => {
  let config;

  beforeEach(() => {
    config = require('../../src/config');
  });

  describe('asyncHandler', () => {
    it('should call next with error on promise rejection', async () => {
      const error = new Error('Test error');
      const mockFn = jest.fn().mockRejectedValue(error);
      const req = {};
      const res = {};
      const next = jest.fn();

      const wrapped = asyncHandler(mockFn);
      await wrapped(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });

    it('should not call next when promise resolves', async () => {
      const mockFn = jest.fn().mockResolvedValue('success');
      const req = {};
      const res = {};
      const next = jest.fn();

      const wrapped = asyncHandler(mockFn);
      await wrapped(req, res, next);

      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('errorHandler', () => {
    let req, res, next;

    beforeEach(() => {
      req = {
        originalUrl: '/test',
        method: 'GET',
        ip: '127.0.0.1',
      };
      res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      };
      next = jest.fn();
    });

    it('should handle errors with status code', () => {
      const error = new Error('Test error');
      error.statusCode = 400;
      error.name = 'BadRequestError';

      errorHandler(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            message: 'Test error',
            code: 'BadRequestError',
          }),
        })
      );
    });

    it('should default to 500 for errors without status code', () => {
      const error = new Error('Unknown error');

      errorHandler(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
    });

    it('should include stack trace in development', () => {
      config.env = 'development';
      
      const error = new Error('Test error');
      error.statusCode = 400;

      errorHandler(error, req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            stack: expect.any(String),
          }),
        })
      );
    });

    it('should not include stack trace in test/production', () => {
      config.env = 'test';
      
      const error = new Error('Test error');
      error.statusCode = 400;

      errorHandler(error, req, res, next);

      const jsonCall = res.json.mock.calls[0][0];
      expect(jsonCall.error.stack).toBeUndefined();
    });

    it('should hide error details in production for 500 errors', () => {
      config.env = 'production';
      
      const error = new Error('Sensitive error');
      error.statusCode = 500;

      errorHandler(error, req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            message: 'Internal Server Error',
          }),
        })
      );
    });
  });

  describe('notFoundHandler', () => {
    it('should create 404 error for unknown routes', () => {
      const req = { originalUrl: '/unknown/route' };
      const res = {};
      const next = jest.fn();

      notFoundHandler(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('/unknown/route'),
          statusCode: 404,
        })
      );
    });
  });

  describe('validate', () => {
    it('should pass validation with valid data', () => {
      const schema = joi.object({
        name: joi.string().required(),
        age: joi.number().required(),
      });

      const req = {
        body: { name: 'Test', age: 25 },
      };
      const res = {};
      const next = jest.fn();

      const middleware = validate(schema);
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(next).not.toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call next with validation error for invalid data', () => {
      const schema = joi.object({
        name: joi.string().required(),
        age: joi.number().required(),
      });

      const req = {
        body: { name: 'Test' }, // Missing age
      };
      const res = {};
      const next = jest.fn();

      const middleware = validate(schema);
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Validation failed',
          statusCode: 422,
          name: 'ValidationError',
        })
      );
    });

    it('should strip unknown properties', () => {
      const schema = joi.object({
        name: joi.string().required(),
      });

      const req = {
        body: { name: 'Test', extra: 'should be removed' },
      };
      const res = {};
      const next = jest.fn();

      const middleware = validate(schema);
      middleware(req, res, next);

      expect(req.body).toEqual({ name: 'Test' });
      expect(req.body.extra).toBeUndefined();
    });

    it('should validate query parameters', () => {
      const schema = joi.object({
        page: joi.number().required(),
      });

      const req = {
        query: { page: '5' },
      };
      const res = {};
      const next = jest.fn();

      const middleware = validate(schema, 'query');
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(req.query.page).toBe(5); // Converted to number
    });
  });
});