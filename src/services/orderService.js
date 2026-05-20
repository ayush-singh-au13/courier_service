import { getCourierAdapter } from '../couriers/index.js';
import { Order, ShipmentStatus } from '../models/Order.js';
import { TrackingHistory } from '../models/TrackingHistory.js';
import { AppError, ErrorCodes } from '../errors/AppError.js';
import { logFailure } from '../utils/logger.js';

export async function createOrder(normalizedPayload, requestId) {
  const { order_id: orderId, courier_partner: courierPartner } = normalizedPayload;

  console.log("orderid",orderId,"courier_partner",courierPartner);
  const existing = await Order.findOne({ orderId });
  if (existing && existing.courierPartner !== courierPartner) {
    throw new AppError(
      409,
      ErrorCodes.DUPLICATE_ORDER,
      `Order ${orderId} already exists with courier_partner=${existing.courierPartner}. Use a different order_id or the same courier_partner.`
    );
  }

  if (existing?.awb && existing.status !== ShipmentStatus.FAILED) {
    return formatOrderResponse(existing);
  }

  let order = existing;
  if (!order) {
    order = await Order.create({
      orderId,
      courierPartner,
      status: ShipmentStatus.PENDING,
      requestPayload: normalizedPayload,
    });
  }

  console.log("courierpartner",courierPartner);

  const adapter = getCourierAdapter(courierPartner);

  try {
    const result = await adapter.createShipment(normalizedPayload);

    if (!result.success) {
      order.status = ShipmentStatus.FAILED;
      order.failureReason = result.failureReason;
      order.courierRequestPayload = result.courierRequestPayload;
      order.courierResponsePayload = result.courierResponsePayload;
      await order.save();

      await appendTracking(orderId, ShipmentStatus.FAILED, result.courierResponsePayload);

      throw new AppError(502, ErrorCodes.COURIER_CLIENT_ERROR, result.failureReason || 'Shipment creation failed');
    }

    order.awb = result.awb;
    order.courierOrderId = result.courierOrderId;
    order.status = result.status;
    order.courierRequestPayload = result.courierRequestPayload;
    order.courierResponsePayload = result.courierResponsePayload;
    order.failureReason = undefined;
    await order.save();

    await appendTracking(orderId, result.status, result.courierResponsePayload);

    return formatOrderResponse(order);
  } catch (err) {
    if (!err.isOperational) {
      order.status = ShipmentStatus.FAILED;
      order.failureReason = err.message;
      await order.save().catch(() => {});
    }

    logFailure({
      orderId,
      courierPartner,
      requestId,
      errorType: err.code || 'CREATE_ORDER_ERROR',
      err,
    });

    throw err;
  }
}

export async function trackOrder(orderId, requestId) {
  const order = await Order.findOne({ orderId });
  if (!order) {
    throw new AppError(404, ErrorCodes.ORDER_NOT_FOUND, `Order not found: ${orderId}`);
  }

  if (!order.awb) {
    throw new AppError(400, ErrorCodes.COURIER_CLIENT_ERROR, 'Order has no AWB — shipment may not have been created');
  }

  const adapter = getCourierAdapter(order.courierPartner);

  try {
    const tracking = await adapter.trackShipment(order.awb);

    if (tracking.status && tracking.status !== order.status) {
      order.status = tracking.status;
      await order.save();
    }

    await appendTracking(orderId, tracking.status, tracking.raw);

    const history = await TrackingHistory.find({ orderId }).sort({ createdAt: -1 }).limit(50);

    return {
      order_id: order.orderId,
      courier_partner: order.courierPartner,
      awb: order.awb,
      status: order.status,
      current_tracking: tracking.events,
      history: history.map((h) => ({
        status: h.status,
        timestamp: h.createdAt,
      })),
    };
  } catch (err) {
    logFailure({
      orderId,
      courierPartner: order.courierPartner,
      requestId,
      errorType: err.code || 'TRACK_ORDER_ERROR',
      err,
    });
    throw err;
  }
}

export async function cancelOrder(orderId, requestId) {
  const order = await Order.findOne({ orderId });
  if (!order) {
    throw new AppError(404, ErrorCodes.ORDER_NOT_FOUND, `Order not found: ${orderId}`);
  }

  if (order.status === ShipmentStatus.CANCELLED) {
    return formatOrderResponse(order);
  }

  if (order.status === ShipmentStatus.DELIVERED) {
    throw new AppError(400, ErrorCodes.ORDER_NOT_CANCELLABLE, 'Delivered orders cannot be cancelled');
  }

  if (!order.awb) {
    throw new AppError(400, ErrorCodes.COURIER_CLIENT_ERROR, 'Order has no AWB to cancel');
  }

  const adapter = getCourierAdapter(order.courierPartner);

  try {
    const result = await adapter.cancelShipment(order.awb);
    order.status = result.status || ShipmentStatus.CANCELLED;
    order.courierResponsePayload = result.courierResponsePayload;
    await order.save();

    await appendTracking(orderId, order.status, result.courierResponsePayload);

    return formatOrderResponse(order);
  } catch (err) {
    logFailure({
      orderId,
      courierPartner: order.courierPartner,
      requestId,
      errorType: err.code || 'CANCEL_ORDER_ERROR',
      err,
    });
    throw err;
  }
}

export async function getOrder(orderId) {
  const order = await Order.findOne({ orderId });
  if (!order) {
    throw new AppError(404, ErrorCodes.ORDER_NOT_FOUND, `Order not found: ${orderId}`);
  }
  return formatOrderResponse(order);
}

async function appendTracking(orderId, status, rawPayload) {
  await TrackingHistory.create({
    orderId,
    status,
    rawPayload,
    source: 'courier',
  });
}

function formatOrderResponse(order) {
  return {
    order_id: order.orderId,
    courier_partner: order.courierPartner,
    courier_order_id: order.courierOrderId,
    awb: order.awb,
    status: order.status,
    batch_id: order.batchId,
    created_at: order.createdAt,
    updated_at: order.updatedAt,
  };
}

export { formatOrderResponse };
