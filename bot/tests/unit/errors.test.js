const {
  ApiError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ValidationError,
  InternalServerError,
  ServiceUnavailableError,
} = require('../../src/utils/errors');

describe('Error Classes', () => {
  describe('ApiError', () => {
    it('should create error with correct properties', () => {
      const error = new ApiError(400, 'Test error');

      expect(error.statusCode).toBe(400);
      expect(error.message).toBe('Test error');
      expect(error.isOperational).toBe(true);
      expect(error).toBeInstanceOf(Error);
    });

    it('should capture stack trace', () => {
      const error = new ApiError(400, 'Test error');

      expect(error.stack).toBeDefined();
    });

    it('should accept custom stack trace', () => {
      const customStack = 'Custom stack trace';
      const error = new ApiError(400, 'Test error', true, customStack);

      expect(error.stack).toBe(customStack);
    });
  });

  describe('BadRequestError', () => {
    it('should create 400 error', () => {
      const error = new BadRequestError('Invalid request');

      expect(error.statusCode).toBe(400);
      expect(error.message).toBe('Invalid request');
      expect(error.name).toBe('BadRequestError');
    });

    it('should use default message', () => {
      const error = new BadRequestError();

      expect(error.message).toBe('Bad Request');
    });
  });

  describe('UnauthorizedError', () => {
    it('should create 401 error', () => {
      const error = new UnauthorizedError('Auth required');

      expect(error.statusCode).toBe(401);
      expect(error.name).toBe('UnauthorizedError');
    });
  });

  describe('ForbiddenError', () => {
    it('should create 403 error', () => {
      const error = new ForbiddenError('Access denied');

      expect(error.statusCode).toBe(403);
      expect(error.name).toBe('ForbiddenError');
    });
  });

  describe('NotFoundError', () => {
    it('should create 404 error', () => {
      const error = new NotFoundError('Resource not found');

      expect(error.statusCode).toBe(404);
      expect(error.name).toBe('NotFoundError');
    });
  });

  describe('ConflictError', () => {
    it('should create 409 error', () => {
      const error = new ConflictError('Conflict detected');

      expect(error.statusCode).toBe(409);
      expect(error.name).toBe('ConflictError');
    });
  });

  describe('ValidationError', () => {
    it('should create 422 error with details', () => {
      const details = [{ field: 'email', message: 'Invalid email' }];
      const error = new ValidationError('Validation failed', details);

      expect(error.statusCode).toBe(422);
      expect(error.name).toBe('ValidationError');
      expect(error.details).toEqual(details);
    });

    it('should work without details', () => {
      const error = new ValidationError('Validation failed');

      expect(error.statusCode).toBe(422);
      expect(error.details).toBeNull();
    });
  });

  describe('InternalServerError', () => {
    it('should create 500 error', () => {
      const error = new InternalServerError('Server error');

      expect(error.statusCode).toBe(500);
      expect(error.name).toBe('InternalServerError');
    });
  });

  describe('ServiceUnavailableError', () => {
    it('should create 503 error', () => {
      const error = new ServiceUnavailableError('Service down');

      expect(error.statusCode).toBe(503);
      expect(error.name).toBe('ServiceUnavailableError');
    });
  });

  describe('Error inheritance', () => {
    it('should all be instances of Error', () => {
      const errors = [
        new ApiError(400, 'test'),
        new BadRequestError(),
        new UnauthorizedError(),
        new ForbiddenError(),
        new NotFoundError(),
        new ConflictError(),
        new ValidationError(),
        new InternalServerError(),
        new ServiceUnavailableError(),
      ];

      errors.forEach(error => {
        expect(error).toBeInstanceOf(Error);
      });
    });

    it('should all be instances of ApiError', () => {
      const errors = [
        new BadRequestError(),
        new UnauthorizedError(),
        new ForbiddenError(),
        new NotFoundError(),
        new ConflictError(),
        new ValidationError(),
        new InternalServerError(),
        new ServiceUnavailableError(),
      ];

      errors.forEach(error => {
        expect(error).toBeInstanceOf(ApiError);
      });
    });
  });
});