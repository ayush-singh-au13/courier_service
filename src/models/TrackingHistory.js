import mongoose from 'mongoose';

const trackingHistorySchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, index: true },
    status: { type: String, required: true },
    rawPayload: { type: mongoose.Schema.Types.Mixed, required: true },
    source: { type: String, enum: ['courier', 'system'], default: 'courier' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

trackingHistorySchema.index({ orderId: 1, createdAt: -1 });

export const TrackingHistory = mongoose.model('TrackingHistory', trackingHistorySchema);
