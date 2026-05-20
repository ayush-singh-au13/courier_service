import { AppError, ErrorCodes } from '../errors/AppError.js';

export function validateBody(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      }));
      return next(new AppError(400, ErrorCodes.VALIDATION_ERROR, 'Validation failed', details));
    }

    req.body = value;
    next();
  };
}

export function validateParams(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.params, { abortEarly: false });

    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      }));
      return next(new AppError(400, ErrorCodes.VALIDATION_ERROR, 'Invalid path parameters', details));
    }

    req.params = value;
    next();
  };
}
