# Design Document — Multi-Courier Integration Platform

## 1. Architecture overview

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│ API Client  │────▶│ Unified REST API │────▶│ OrderService        │
│ (OMS/Web)   │     │ (Express)        │     │                     │
└─────────────┘     └────────┬─────────┘     └──────────┬──────────┘
                             │ bulk 202                  │
                             ▼                           ▼
                    ┌────────────────┐         ┌──────────────────┐
                    │ BullMQ Queue   │         │ CourierRegistry  │
                    │ (Redis)        │         │ → Adapter        │
                    └────────┬───────┘         └────────┬─────────┘
                             │                          │
                    ┌────────▼───────┐                  ▼
                    │ Worker         │         ┌──────────────────┐
                    │ (concurrent)   │         │ UrbaneBolt / Mock│
                    └────────────────┘         └──────────────────┘
                             │
                             ▼
                    ┌────────────────┐
                    │ MongoDB        │
                    │ orders, history│
                    │ bulk_batches   │
                    └────────────────┘
```

Consumers interact only with **normalized** request/response contracts. Courier-specific JSON is built inside adapters and stored for audit.

## 2. Design pattern: Strategy + Adapter + Registry

| Pattern | Role |
|---------|------|
| **Adapter** | Each courier implements `CourierAdapter` (auth, create, track, cancel). |
| **Strategy** | `OrderService` selects adapter by `courier_partner` at runtime. |
| **Registry** | `getCourierAdapter()` maps string id → singleton adapter instance. |

**Why:** Adding Delhivery/Shiprocket means a new folder under `couriers/` and one `case` in the registry — controllers and DTOs stay fixed, satisfying the open/closed principle.

## 3. Database schema

### `orders`

| Field | Type | Notes |
|-------|------|-------|
| `orderId` | string, unique | Client idempotency key |
| `courierPartner` | string | e.g. `urbanebolt` |
| `courierOrderId` | string | Partner reference |
| `awb` | string | Tracking number |
| `status` | enum | CREATED, IN_TRANSIT, DELIVERED, … |
| `requestPayload` | object | Normalized request (audit) |
| `courierRequestPayload` | object | Outbound to partner |
| `courierResponsePayload` | object | Partner response |
| `failureReason` | string | On FAILED |
| `batchId` | string | Optional bulk batch link |
| `createdAt` / `updatedAt` | dates | |

### `trackinghistories` (append-only)

| Field | Type |
|-------|------|
| `orderId` | string |
| `status` | string (normalized) |
| `rawPayload` | object (full courier payload) |
| `createdAt` | date |

### `bulkbatches`

| Field | Type |
|-------|------|
| `batchId` | UUID |
| `status` | QUEUED → PROCESSING → COMPLETED / PARTIAL / FAILED |
| `total`, `processed`, `succeeded`, `failed` | counts |
| `results[]` | per-order success/failure |

## 4. Cross-cutting concerns

### Retries

- **5xx / network / timeout:** `withRetry()` with exponential backoff (`URBANEBOLT_RETRY_*`).
- **401 from courier:** Clear token cache, re-authenticate, single retry.
- **4xx from courier:** Mapped to `COURIER_CLIENT_ERROR` — no raw partner message leaked to API clients.

### Logging

Failures log: `orderId`, `courierPartner`, `requestId`, `errorType`, stack (internal).

### Validation

Joi validates unified schema at the edge; unknown `courier_partner` → `UNKNOWN_COURIER` with supported list.

## 5. Bulk processing trade-offs

We chose **accept-and-defer** (202 + `batch_id`):

- Keeps gateway latency low under 100 concurrent partner calls.
- Worker processes chunks of `BULK_CONCURRENCY` orders in parallel.
- Partial success is visible in `results[]` per `order_id`.
- Idempotency reuses existing `Order` rows when `order_id` already has an AWB.

Alternative synchronous processing would simplify clients but violate responsiveness requirements at scale.

## 6. UrbaneBolt mapping

| Unified op | UrbaneBolt UAT endpoint |
|------------|-------------------------|
| Auth | `POST /api/v1/auth/getToken/` |
| Create | `POST /api/v1/services/manifest/` |
| Track | `GET /api/v1/services/tracking-pub/?awb=` |
| Cancel | `POST /api/v1/services/cancel/` `{ awbs }` |

Status strings from the partner are normalized via `mapUrbaneBoltStatus()`.

## 7. Mock courier

`MockCourierAdapter` implements the same interface with in-memory state — proves registry wiring without external dependencies. Enable via `courier_partner: "mock"`.

## 8. Future extensions

- Webhook ingestion for push tracking (append to `trackinghistories`).
- Reconciliation job for `FAILED` orders with persisted payloads.
- Rate limiting per courier partner in the worker.
