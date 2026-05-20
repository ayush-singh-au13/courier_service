import { v4 as uuidv4 } from 'uuid';
import { BulkBatch } from '../models/BulkBatch.js';
import { Order } from '../models/Order.js';
import { createOrder, formatOrderResponse } from './orderService.js';
import { getBulkOrderQueue } from '../queues/bulkOrderQueue.js';
import { AppError, ErrorCodes } from '../errors/AppError.js';
import { config } from '../config/index.js';

export async function enqueueBulkOrders(orders, requestId) {
  if (orders.length > config.bulk.maxOrders) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, `Bulk request exceeds maximum of ${config.bulk.maxOrders} orders`);
  }

  const batchId = uuidv4();

  const batch = await BulkBatch.create({
    batchId,
    status: 'QUEUED',
    total: orders.length,
    results: [],
  });

  const queue = getBulkOrderQueue();
  const job = await queue.add(
    'process-batch',
    { batchId, orders, requestId },
    { jobId: batchId, removeOnComplete: 100, removeOnFail: 50 }
  );

  return {
    batch_id: batchId,
    status: 'QUEUED',
    total: orders.length,
    message: 'Batch accepted for asynchronous processing. Poll GET /api/v1/orders/bulk/:batch_id for results.',
  };
}

export async function getBatchStatus(batchId) {
  const batch = await BulkBatch.findOne({ batchId });
  if (!batch) {
    throw new AppError(404, ErrorCodes.BATCH_NOT_FOUND, `Batch not found: ${batchId}`);
  }

  return {
    batch_id: batch.batchId,
    status: batch.status,
    total: batch.total,
    processed: batch.processed,
    succeeded: batch.succeeded,
    failed: batch.failed,
    results: batch.results,
    created_at: batch.createdAt,
    updated_at: batch.updatedAt,
  };
}

export async function processBulkOrderItem(orderPayload, batchId, requestId) {
  const { order_id: orderId } = orderPayload;

  const existing = await Order.findOne({ orderId });
  if (existing?.awb && existing.status !== 'FAILED') {
    return {
      orderId,
      success: true,
      duplicate: true,
      data: formatOrderResponse(existing),
    };
  }

  try {
    const result = await createOrder({ ...orderPayload, batch_id: batchId }, requestId);
    if (batchId) {
      await Order.updateOne({ orderId }, { $set: { batchId } });
    }
    return { orderId, success: true, data: result };
  } catch (err) {
    return {
      orderId,
      success: false,
      error: {
        code: err.code || ErrorCodes.INTERNAL_ERROR,
        message: err.message,
      },
    };
  }
}

export async function finalizeBatchResult(batchId, result) {
  const batch = await BulkBatch.findOne({ batchId });
  if (!batch) return;

  batch.results.push({
    orderId: result.orderId,
    success: result.success,
    status: result.data?.status,
    awb: result.data?.awb,
    courierOrderId: result.data?.courier_order_id,
    error: result.error,
  });

  batch.processed += 1;
  if (result.success) batch.succeeded += 1;
  else batch.failed += 1;

  if (batch.processed >= batch.total) {
    if (batch.failed === 0) batch.status = 'COMPLETED';
    else if (batch.succeeded === 0) batch.status = 'FAILED';
    else batch.status = 'PARTIAL';
  } else {
    batch.status = 'PROCESSING';
  }

  await batch.save();
}
