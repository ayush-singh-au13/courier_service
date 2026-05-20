import mongoose from 'mongoose';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { startBulkOrderWorker } from './bulkOrderWorker.js';

async function bootstrap() {
  await mongoose.connect(config.mongodbUri);
  logger.info('Worker connected to MongoDB');

  const worker = startBulkOrderWorker();
  logger.info('Bulk order worker started');

  const shutdown = async () => {
    await worker.close();
    await mongoose.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  logger.error(err, 'Worker failed to start');
  process.exit(1);
});
