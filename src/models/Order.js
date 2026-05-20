import mongoose from 'mongoose';

export const ShipmentStatus = {
  PENDING: 'PENDING',
  CREATED: 'CREATED',
  PICKED_UP: 'PICKED_UP',
  IN_TRANSIT: 'IN_TRANSIT',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  FAILED: 'FAILED',
};

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true, index: true },
    courierPartner: { type: String, required: true, index: true },
    courierOrderId: { type: String },
    awb: { type: String, index: true },
    status: {
      type: String,
      enum: Object.values(ShipmentStatus),
      default: ShipmentStatus.PENDING,
    },
    requestPayload: { type: mongoose.Schema.Types.Mixed, required: true },
    courierRequestPayload: { type: mongoose.Schema.Types.Mixed },
    courierResponsePayload: { type: mongoose.Schema.Types.Mixed },
    failureReason: { type: String },
    batchId: { type: String, index: true },
  },
  { timestamps: true }
);

export const Order = mongoose.model('Order', orderSchema);
