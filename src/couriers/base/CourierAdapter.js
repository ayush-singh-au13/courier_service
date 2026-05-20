/**
 * Abstract courier adapter — each partner implements this contract.
 */
export class CourierAdapter {
  constructor(partnerId) {
    if (new.target === CourierAdapter) {
      throw new Error('CourierAdapter cannot be instantiated directly');
    }
    this.partnerId = partnerId;
  }

  async authenticate() {
    throw new Error('authenticate() not implemented');
  }

  async createShipment(normalizedOrder) {
    throw new Error('createShipment() not implemented');
  }

  async trackShipment(awb) {
    throw new Error('trackShipment() not implemented');
  }

  async cancelShipment(awb) {
    throw new Error('cancelShipment() not implemented');
  }

  mapStatus(courierStatus) {
    throw new Error('mapStatus() not implemented');
  }
}
