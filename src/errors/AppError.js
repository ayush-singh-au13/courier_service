export const ErrorCodes = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNKNOWN_COURIER: 'UNKNOWN_COURIER',
  ORDER_NOT_FOUND: 'ORDER_NOT_FOUND',
  BATCH_NOT_FOUND: 'BATCH_NOT_FOUND',
  DUPLICATE_ORDER: 'DUPLICATE_ORDER',
  COURIER_CLIENT_ERROR: 'COURIER_CLIENT_ERROR',
  COURIER_SERVER_ERROR: 'COURIER_SERVER_ERROR',
  COURIER_UNAVAILABLE: 'COURIER_UNAVAILABLE',
  ORDER_NOT_CANCELLABLE: 'ORDER_NOT_CANCELLABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
};

export class AppError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export function formatErrorResponse(err, requestId) {
  if (err.isOperational) {
    return {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
        requestId,
      },
    };
  }

  return {
    success: false,
    error: {
      code: ErrorCodes.INTERNAL_ERROR,
      message: 'An unexpected error occurred',
      requestId,
    },
  };
}
