import { formatErrorResponse } from '../errors/AppError.js';
import { logger } from '../utils/logger.js';

export function errorHandler(err, req, res, _next) {
  const requestId = req.requestId;

  if (!err.isOperational) {
    logger.error({ err, requestId, stack: err.stack }, 'Unhandled error');
  }

  const statusCode = err.statusCode || 500;
  const body = formatErrorResponse(err, requestId);

  res.status(statusCode).json(body);
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route not found: ${req.method} ${req.path}`,
      requestId: req.requestId,
    },
  });
}
