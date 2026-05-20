import { Worker } from 'bullmq';
import { getRedisConnection, BULK_QUEUE_NAME } from '../queues/bulkOrderQueue.js';
import { processBulkOrderItem, finalizeBatchResult } from '../services/bulkOrderService.js';
import { BulkBatch } from '../models/BulkBatch.js';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

export function startBulkOrderWorker() {
  const worker = new Worker(
    BULK_QUEUE_NAME,
    async (job) => {
      const { batchId, orders, requestId } = job.data;

      await BulkBatch.updateOne({ batchId }, { $set: { status: 'PROCESSING' } });

      const chunks = [];
      for (let i = 0; i < orders.length; i += config.bulk.concurrency) {
        chunks.push(orders.slice(i, i + config.bulk.concurrency));
      }

      for (const chunk of chunks) {
        const results = await Promise.all(
          chunk.map((order) => processBulkOrderItem(order, batchId, requestId))
        );

        for (const result of results) {
          await finalizeBatchResult(batchId, result);
        }
      }

      logger.info({ batchId, total: orders.length }, 'Bulk batch processing completed');
      return { batchId, processed: orders.length };
    },
    {
      connection: getRedisConnection(),
      concurrency: 1,
    }
  );

  worker.on('failed', (job, err) => {
    logger.error({ batchId: job?.data?.batchId, err: err.message }, 'Bulk job failed');
  });

  return worker;
}
