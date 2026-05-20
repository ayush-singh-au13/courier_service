# Multi-Courier Integration Platform

Courier-agnostic logistics API with **UrbaneBolt** (UAT) as the first integration and a **MockCourier** adapter demonstrating plug-in extensibility. Bulk orders are processed asynchronously via **BullMQ**.

## Prerequisites

- Node.js 18+
- MongoDB 6+
- Redis 6+ (for BullMQ bulk processing)

## Setup

```bash
npm install
cp .env.example .env
# Edit .env with UrbaneBolt credentials from the integration team
```

### Environment variables

| Variable | Description |
|----------|-------------|
| `PORT` | API port (default `3000`) |
| `MONGODB_URI` | MongoDB connection string |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | Redis for BullMQ |
| `URBANEBOLT_*` | UAT base URL, credentials, customer code, timeout, retries |
| `BULK_CONCURRENCY` | Parallel courier calls per batch chunk (default `10`) |
| `BULK_MAX_ORDERS` | Max orders per bulk request (default `100`) |
| `MOCK_COURIER_*` | Mock adapter settings |

## Run

**Terminal 1 — API**

```bash
npm run dev
```

**Terminal 2 — Bulk worker** (required for `POST /api/v1/orders/bulk`)

```bash
npm run worker
```

Or both together:

```bash
npm run dev:all
```

Health check: `GET http://localhost:3000/health`

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/v1/orders` | Create single shipment |
| `GET` | `/api/v1/orders/:order_id` | Get order by client `order_id` |
| `GET` | `/api/v1/orders/:order_id/track` | Track shipment (updates DB + history) |
| `POST` | `/api/v1/orders/:order_id/cancel` | Cancel shipment |
| `POST` | `/api/v1/orders/bulk` | Bulk create (async, returns `batch_id`) |
| `GET` | `/api/v1/orders/bulk/:batch_id` | Poll bulk batch status & per-order results |
| `GET` | `/api/v1/orders/couriers` | List supported `courier_partner` values |

### Normalized create-order body

```json
{
  "courier_partner": "urbanebolt",
  "order_id": "ORD-1001",
  "service": { "type": "SDD" },
  "shipper": {
    "name": "Sender",
    "mobile": "9876543210",
    "email": "sender@example.com",
    "address": "Shipper address line",
    "city": "Gurgaon",
    "state": "Haryana",
    "pincode": "122001"
  },
  "consignee": {
    "name": "Receiver",
    "mobile": "9876543211",
    "email": "receiver@example.com",
    "address": "Consignee address line",
    "city": "Delhi",
    "state": "Delhi",
    "pincode": "110001"
  },
  "package": {
    "weight": 1.5,
    "length": 10,
    "width": 10,
    "height": 10,
    "pieces": 1,
    "description": "Books"
  },
  "payment": {
    "mode": "COD",
    "cod_amount": 500,
    "declared_value": 500
  }
}
```

Use `"courier_partner": "mock"` to test without UrbaneBolt credentials.

### Error response shape (all endpoints)

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [{ "field": "order_id", "message": "\"order_id\" is required" }],
    "requestId": "uuid"
  }
}
```

## Bulk processing design

`POST /api/v1/orders/bulk` returns **HTTP 202** immediately with a `batch_id`. Orders are enqueued to BullMQ and processed by a separate worker with configurable concurrency.

**Trade-offs**

| Approach | Pros | Cons |
|----------|------|------|
| **Async + batch_id (chosen)** | HTTP stays fast; scales to 100 orders; partial failures tracked | Client must poll `GET .../bulk/:batch_id` |
| Sync in-request | Simple client | Blocks 30s+; risk of timeouts |
| Streaming | Live progress | Harder with Express; still ties connection |

**Idempotency:** Re-submitting the same `order_id` returns the existing shipment (no duplicate AWB).

## Testing

### cURL examples

See [`docs/curl-examples.sh`](docs/curl-examples.sh).

### Postman

Import [`postman/Courier-Integration-API.postman_collection.json`](postman/Courier-Integration-API.postman_collection.json).

## Adding a new courier

1. Create `src/couriers/<partner>/<Partner>Adapter.js` extending `CourierAdapter`.
2. Implement `authenticate`, `createShipment`, `trackShipment`, `cancelShipment`, `mapStatus`.
3. Add mapper to translate normalized schema ↔ partner API.
4. Register in `src/couriers/index.js` `getOrCreateAdapter` switch.
5. Add config block in `src/config/index.js` and `.env.example`.
6. Add partner id to Joi `courier_partner` validation via `listSupportedCouriers()`.

No changes to routes, controllers, or unified DTOs are required.

## Assumptions

- UrbaneBolt **Manifest API** (`POST /api/v1/services/manifest/`) is used for order creation.
- UAT credentials are provided via env (sample values in Postman docs are not committed).
- `order_id` is the client-supplied unique business identifier (idempotency key).
- Redis and MongoDB are available in all environments that use bulk processing.

## Project structure

```
src/
  couriers/       # Adapter pattern — urbanebolt, mock
  controllers/    # Thin HTTP layer
  services/       # Business logic
  models/         # Order, TrackingHistory, BulkBatch
  queues/         # BullMQ queue definition
  workers/        # Background bulk processor
  validators/     # Joi schemas
  middleware/     # Validation, errors, request ID
```

See [DESIGN.md](DESIGN.md) for architecture details.
