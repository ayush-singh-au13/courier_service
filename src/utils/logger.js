import pino from 'pino';
import { config } from '../config/index.js';

export const logger = pino({
  level: config.env === 'production' ? 'info' : 'debug',
  transport:
    config.env === 'development'
      ? { target: 'pino/file', options: { destination: 1 } }
      : undefined,
});

export function logFailure({ orderId, courierPartner, requestId, errorType, err, message }) {
  logger.error(
    {
      orderId,
      courierPartner,
      requestId,
      errorType,
      message: message || err?.message,
      stack: err?.stack,
    },
    'Operation failed'
  );
}
