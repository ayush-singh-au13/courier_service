import mongoose from 'mongoose';
import app from './app.js';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await mongoose.connect(config.mongodbUri);
  logger.info('Connected to MongoDB');

  app.listen(config.port, () => {
    logger.info(`API server listening on port ${config.port}`);
  });
}

bootstrap().catch((err) => {
  logger.error(err, 'Failed to start server');
  process.exit(1);
});
