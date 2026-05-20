import dotenv from 'dotenv';

dotenv.config();

const num = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: num(process.env.PORT, 5500),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/courier_integration',
  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: num(process.env.REDIS_PORT, 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  bulk: {
    maxOrders: num(process.env.BULK_MAX_ORDERS, 100),
    concurrency: num(process.env.BULK_CONCURRENCY, 10),
  },
  couriers: {
    urbanebolt: {
      id: 'urbanebolt',
      baseUrl: process.env.URBANEBOLT_BASE_URL || 'https://uat.urbanebolt.in',
      username: process.env.URBANEBOLT_USERNAME,
      password: process.env.URBANEBOLT_PASSWORD,
      customerCode: process.env.URBANEBOLT_CUSTOMER_CODE || 'UEBCUS0008',
      timeoutMs: num(process.env.URBANEBOLT_TIMEOUT_MS, 30000),
      retryCount: num(process.env.URBANEBOLT_RETRY_COUNT, 3),
      retryDelayMs: num(process.env.URBANEBOLT_RETRY_DELAY_MS, 1000),
    },
    mock: {
      id: 'mock',
      simulateFailure: process.env.MOCK_COURIER_SIMULATE_FAILURE === 'true',
      delayMs: num(process.env.MOCK_COURIER_DELAY_MS, 100),
    },
  },
};

export const supportedCouriers = Object.keys(config.couriers);
