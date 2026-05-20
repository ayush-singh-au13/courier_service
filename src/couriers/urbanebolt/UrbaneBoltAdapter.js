import { CourierAdapter } from '../base/CourierAdapter.js';
import { UrbaneBoltClient } from './client.js';
import {
  toUrbaneBoltManifest,
  parseManifestResponse,
  parseTrackingResponse,
  mapUrbaneBoltStatus,
} from './mapper.js';
import { config } from '../../config/index.js';
import { ShipmentStatus } from '../../models/Order.js';

export class UrbaneBoltAdapter extends CourierAdapter {
  constructor() {
    super('urbanebolt');
    this.client = new UrbaneBoltClient();
    this.customerCode = config.couriers.urbanebolt.customerCode;
  }

  async authenticate() {
    return this.client.authenticate();
  }

  async createShipment(normalizedOrder) {
    const manifestPayload = [toUrbaneBoltManifest(normalizedOrder, this.customerCode)];
    const rawRequest = manifestPayload;
    const rawResponse = await this.client.manifest(manifestPayload);
    const parsed = parseManifestResponse(rawResponse, normalizedOrder.order_id);

    if (!parsed.success || !parsed.awb) {
      return {
        success: false,
        status: ShipmentStatus.FAILED,
        failureReason: parsed.message || 'Shipment creation failed at courier',
        courierRequestPayload: rawRequest,
        courierResponsePayload: rawResponse,
      };
    }

    return {
      success: true,
      awb: String(parsed.awb),
      courierOrderId: String(parsed.courierOrderId),
      status: parsed.status,
      courierRequestPayload: rawRequest,
      courierResponsePayload: rawResponse,
    };
  }

  async trackShipment(awb) {
    const rawResponse = await this.client.track(awb);
    return parseTrackingResponse(rawResponse);
  }

  async cancelShipment(awb) {
    const rawResponse = await this.client.cancel(awb);
    return {
      success: true,
      status: ShipmentStatus.CANCELLED,
      courierResponsePayload: rawResponse,
    };
  }

  mapStatus(courierStatus) {
    return mapUrbaneBoltStatus(courierStatus);
  }
}
