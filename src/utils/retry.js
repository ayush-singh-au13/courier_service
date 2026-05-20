import { logger } from './logger.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isRetryableError(err) {
  if (!err) return false;
  const status = err.response?.status ?? err.statusCode;
  if (status && status >= 400 && status < 500) return false;
  if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT' || err.code === 'ENOTFOUND') {
    return true;
  }
  return !status || status >= 500;
}

export async function withRetry(fn, options = {}) {
  const {
    retries = 3,
    delayMs = 1000,
    backoffMultiplier = 2,
    shouldRetry = isRetryableError,
    onRetry,
  } = options;

  let lastError;
  let delay = delayMs;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (attempt >= retries || !shouldRetry(err)) {
        throw err;
      }
      logger.warn({ attempt: attempt + 1, delay, message: err.message }, 'Retrying after failure');
      onRetry?.(err, attempt + 1);
      await sleep(delay);
      delay *= backoffMultiplier;
    }
  }

  throw lastError;
}
