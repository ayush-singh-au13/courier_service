import { Queue } from 'bullmq';
import { config } from '../config/index.js';

let bulkOrderQueue;

export function getRedisConnection() {
  return {
    host: config.redis.host,
    port: config.redis.port,
    maxRetriesPerRequest: null,
  };
}

export function getBulkOrderQueue() {
  if (!bulkOrderQueue) {
    bulkOrderQueue = new Queue('bulk-orders', {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 1,
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });
  }
  return bulkOrderQueue;
}

export const BULK_QUEUE_NAME = 'bulk-orders';
