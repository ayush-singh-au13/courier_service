import * as orderService from '../services/orderService.js';
import * as bulkOrderService from '../services/bulkOrderService.js';
import { listSupportedCouriers } from '../couriers/index.js';

export async function createOrder(req, res) {
  const result = await orderService.createOrder(req.body, req.requestId);
  res.status(201).json({ success: true, data: result });
}

export async function getOrder(req, res) {
  const result = await orderService.getOrder(req.params.order_id);
  res.json({ success: true, data: result });
}

export async function trackOrder(req, res) {
  const result = await orderService.trackOrder(req.params.order_id, req.requestId);
  res.json({ success: true, data: result });
}

export async function cancelOrder(req, res) {
  const result = await orderService.cancelOrder(req.params.order_id, req.requestId);
  res.json({ success: true, data: result });
}

export async function bulkCreateOrders(req, res) {
  const result = await bulkOrderService.enqueueBulkOrders(req.body.orders, req.requestId);
  res.status(202).json({ success: true, data: result });
}

export async function getBulkBatch(req, res) {
  const result = await bulkOrderService.getBatchStatus(req.params.batch_id);
  res.json({ success: true, data: result });
}

export async function listCouriers(_req, res) {
  res.json({ success: true, data: { supported_couriers: listSupportedCouriers() } });
}
