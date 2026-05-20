import { UrbaneBoltAdapter } from './urbanebolt/UrbaneBoltAdapter.js';
import { MockCourierAdapter } from './mock/MockCourierAdapter.js';
import { AppError, ErrorCodes } from '../errors/AppError.js';
import { config } from '../config/index.js';

const adapters = new Map();

function getOrCreateAdapter(partnerId) {
  if (adapters.has(partnerId)) {
    return adapters.get(partnerId);
  }

  let adapter;
  switch (partnerId) {
    case 'urbanebolt':
      adapter = new UrbaneBoltAdapter();
      break;
    case 'mock':
      adapter = new MockCourierAdapter();
      break;
    default:
      return null;
  }

  adapters.set(partnerId, adapter);
  return adapter;
}

export function getCourierAdapter(courierPartner) {
  const id = String(courierPartner || '').toLowerCase().trim();
  const adapter = getOrCreateAdapter(id);

  if (!adapter) {
    throw new AppError(400, ErrorCodes.UNKNOWN_COURIER, `Unknown courier partner: ${courierPartner}`, {
      supported_couriers: config.couriers ? Object.keys(config.couriers) : ['urbanebolt', 'mock'],
    });
  }

  return adapter;
}

export function listSupportedCouriers() {
  return Object.keys(config.couriers);
}
