import mongoose from 'mongoose';

const bulkResultSchema = new mongoose.Schema(
  {
    orderId: String,
    success: Boolean,
    status: String,
    awb: String,
    courierOrderId: String,
    error: {
      code: String,
      message: String,
    },
  },
  { _id: false }
);

const bulkBatchSchema = new mongoose.Schema(
  {
    batchId: { type: String, required: true, unique: true, index: true },
    status: {
      type: String,
      enum: ['QUEUED', 'PROCESSING', 'COMPLETED', 'PARTIAL', 'FAILED'],
      default: 'QUEUED',
    },
    total: { type: Number, required: true },
    processed: { type: Number, default: 0 },
    succeeded: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    results: [bulkResultSchema],
  },
  { timestamps: true }
);

export const BulkBatch = mongoose.model('BulkBatch', bulkBatchSchema);
