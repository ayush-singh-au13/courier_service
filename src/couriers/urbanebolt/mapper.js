import { ShipmentStatus } from '../../models/Order.js';

const STATUS_MAP = {
  booked: ShipmentStatus.CREATED,
  manifested: ShipmentStatus.CREATED,
  created: ShipmentStatus.CREATED,
  picked: ShipmentStatus.PICKED_UP,
  'picked up': ShipmentStatus.PICKED_UP,
  pickup: ShipmentStatus.PICKED_UP,
  intransit: ShipmentStatus.IN_TRANSIT,
  'in transit': ShipmentStatus.IN_TRANSIT,
  transit: ShipmentStatus.IN_TRANSIT,
  ofd: ShipmentStatus.OUT_FOR_DELIVERY,
  'out for delivery': ShipmentStatus.OUT_FOR_DELIVERY,
  delivered: ShipmentStatus.DELIVERED,
  cancelled: ShipmentStatus.CANCELLED,
  canceled: ShipmentStatus.CANCELLED,
  rto: ShipmentStatus.IN_TRANSIT,
  undelivered: ShipmentStatus.FAILED,
  failed: ShipmentStatus.FAILED,
};

export function mapUrbaneBoltStatus(rawStatus) {
  if (!rawStatus) return ShipmentStatus.CREATED;
  const key = String(rawStatus).toLowerCase().trim();
  return STATUS_MAP[key] || ShipmentStatus.IN_TRANSIT;
}

export function toUrbaneBoltManifest(order, customerCode) {
  const { shipper, consignee, returnAddress, package: pkg, payment, invoice, service } = order;

  // Format invoiceDate to YYYY-MM-DD (10 chars max)
  let invoiceDateFormatted = new Date().toISOString().slice(0, 10);
  if (invoice?.date) {
    // Handle both ISO strings and Date objects
    const dateStr = typeof invoice.date === 'string' ? invoice.date : invoice.date.toISOString();
    invoiceDateFormatted = dateStr.slice(0, 10);
  }

  return {
    customerCode,
    orderNumber: order.order_id,
    declaredValue: payment?.declared_value ?? 0,
    collectableValue: payment?.cod_amount ?? 0,
    itemDescription: pkg?.description || 'General Goods',
    height: pkg?.height ?? 10,
    length: pkg?.length ?? 10,
    breadth: pkg?.width ?? 10,
    weight: pkg?.weight ?? 1,
    pieces: pkg?.pieces ?? 1,
    serviceType: service?.type || 'SDD',
    payMode: payment?.mode || 'PPD',
    rtnCity: returnAddress?.city || shipper.city,
    rtnName: returnAddress?.name || shipper.name,
    consCity: consignee.city,
    consName: consignee.name,
    rtnEmail: returnAddress?.email || shipper.email,
    rtnState: returnAddress?.state || shipper.state,
    shprCity: shipper.city,
    shprName: shipper.name,
    consEmail: consignee.email,
    consState: consignee.state,
    rtnMobile: returnAddress?.mobile || shipper.mobile,
    shprEmail: shipper.email,
    shprState: shipper.state,
    consMobile: consignee.mobile,
    rtnAddress: returnAddress?.address || shipper.address,
    rtnAddressType: returnAddress?.address_type || 'Seller',
    rtnCountry: returnAddress?.country || 'INDIA',
    rtnPincode: returnAddress?.pincode || shipper.pincode,
    shprMobile: shipper.mobile,
    consAddress: consignee.address,
    consAddressType: consignee.address_type || 'Home',
    consCountry: consignee.country || 'INDIA',
    consPincode: consignee.pincode,
    invoiceNumber: invoice?.number || order.order_id,
    invoiceDate: invoiceDateFormatted,
    shprAddress: shipper.address,
    shprAddressType: shipper.address_type || 'Seller',
    shprCountry: shipper.country || 'INDIA',
    shprPincode: shipper.pincode,
    invoiceValue: invoice?.value ?? payment?.declared_value ?? 0,
    itemQuantity: pkg?.quantity ?? 1,
  };
}

export function parseManifestResponse(responseData, orderId) {
  // Handle UrbaneBolt response structure with successResponse and errorResponse arrays
  const response = Array.isArray(responseData) ? { data: responseData } : responseData;
  
  // Check for success/error response arrays
  const successItems = response?.successResponse || [];
  const errorItems = response?.errorResponse || [];
  
  // Find matching order in success responses
  const successItem = successItems.find((r) => r?.orderNumber === orderId) || successItems[0];
  const errorItem = errorItems.find((r) => r?.orderNumber === orderId) || errorItems[0];
  
  // Determine success: should have a success item with AWB, no errors for this order
  const hasSuccess = successItem && (successItem.awb || successItem.AWB || successItem.awbNumber);
  const hasError = errorItem && errorItem.message;
  const success = hasSuccess && !hasError;
  
  const awb = successItem?.awbNumber || successItem?.awb || successItem?.AWB || successItem?.waybill;
  const courierOrderId = successItem?.orderNumber || errorItem?.orderNumber || orderId;
  const status = mapUrbaneBoltStatus(successItem?.status || successItem?.shipmentStatus || 'created');
  const message = errorItem?.message || successItem?.message || successItem?.error || successItem?.remark;
  
  return {
    success,
    awb,
    courierOrderId,
    status,
    raw: { successResponse: successItems, errorResponse: errorItems },
    message,
  };
}

export function parseTrackingResponse(data) {
  const tracking = data?.data || data;
  const events = tracking?.trackingHistory || tracking?.history || tracking?.events || [];
  const currentStatus = mapUrbaneBoltStatus(
    tracking?.currentStatus || tracking?.status || events[0]?.status
  );

  return {
    awb: tracking?.awb || tracking?.AWB,
    status: currentStatus,
    events: Array.isArray(events) ? events : [],
    raw: data,
  };
}
