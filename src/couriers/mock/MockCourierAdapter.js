import { CourierAdapter } from '../base/CourierAdapter.js';
import { ShipmentStatus } from '../../models/Order.js';
import { config } from '../../config/index.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Mock courier adapter — demonstrates plug-in architecture without external API.
 */
export class MockCourierAdapter extends CourierAdapter {
  constructor() {
    super('mock');
    this.cfg = config.couriers.mock;
    this.shipments = new Map();
  }

  async authenticate() {
    return 'mock-token';
  }

  async createShipment(normalizedOrder) {
    await sleep(this.cfg.delayMs);

    if (this.cfg.simulateFailure) {
      return {
        success: false,
        status: ShipmentStatus.FAILED,
        failureReason: 'Simulated courier failure',
        courierRequestPayload: normalizedOrder,
        courierResponsePayload: { error: 'SIMULATED_FAILURE' },
      };
    }

    const awb = `MOCK${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const record = {
      awb,
      orderId: normalizedOrder.order_id,
      status: ShipmentStatus.CREATED,
      events: [{ status: 'CREATED', timestamp: new Date().toISOString() }],
    };
    this.shipments.set(awb, record);

    return {
      success: true,
      awb,
      courierOrderId: `MOCK-ORD-${normalizedOrder.order_id}`,
      status: ShipmentStatus.CREATED,
      courierRequestPayload: normalizedOrder,
      courierResponsePayload: { awb, status: 'CREATED' },
    };
  }

  async trackShipment(awb) {
    await sleep(this.cfg.delayMs);
    const record = this.shipments.get(awb);
    if (!record) {
      return {
        awb,
        status: ShipmentStatus.IN_TRANSIT,
        events: [{ status: 'IN_TRANSIT', timestamp: new Date().toISOString() }],
        raw: { message: 'Shipment found in mock network' },
      };
    }

    return {
      awb,
      status: record.status,
      events: record.events,
      raw: record,
    };
  }

  async cancelShipment(awb) {
    await sleep(this.cfg.delayMs);
    const record = this.shipments.get(awb);
    if (record) {
      record.status = ShipmentStatus.CANCELLED;
      record.events.push({ status: 'CANCELLED', timestamp: new Date().toISOString() });
    }

    return {
      success: true,
      status: ShipmentStatus.CANCELLED,
      courierResponsePayload: { awb, status: 'CANCELLED' },
    };
  }

  mapStatus(courierStatus) {
    const key = String(courierStatus).toUpperCase();
    return ShipmentStatus[key] || ShipmentStatus.IN_TRANSIT;
  }
}
