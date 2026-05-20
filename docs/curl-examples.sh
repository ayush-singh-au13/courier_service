#!/usr/bin/env bash
# Courier Integration API — cURL examples
BASE_URL="${BASE_URL:-http://localhost:3000}"

# Health
curl -s "$BASE_URL/health" | jq .

# List couriers
curl -s "$BASE_URL/api/v1/orders/couriers" | jq .

# Create order (mock — no UrbaneBolt credentials needed)
curl -s -X POST "$BASE_URL/api/v1/orders" \
  -H "Content-Type: application/json" \
  -d '{
    "courier_partner": "mock",
    "order_id": "ORD-MOCK-001",
    "shipper": {
      "name": "Sender", "mobile": "9876543210",
      "address": "Shipper St", "city": "Gurgaon", "state": "HR", "pincode": "122001"
    },
    "consignee": {
      "name": "Receiver", "mobile": "9876543211",
      "address": "Receiver St", "city": "Delhi", "state": "DL", "pincode": "110001"
    },
    "package": { "weight": 1.2, "description": "Test" },
    "payment": { "mode": "PPD", "declared_value": 100 }
  }' | jq .

# Track
curl -s "$BASE_URL/api/v1/orders/ORD-MOCK-001/track" | jq .

# Cancel
curl -s -X POST "$BASE_URL/api/v1/orders/ORD-MOCK-001/cancel" | jq .

# Bulk create
curl -s -X POST "$BASE_URL/api/v1/orders/bulk" \
  -H "Content-Type: application/json" \
  -d '{
    "orders": [
      {
        "courier_partner": "mock",
        "order_id": "ORD-BULK-001",
        "shipper": { "name": "S", "mobile": "1", "address": "A", "city": "C", "state": "S", "pincode": "1" },
        "consignee": { "name": "R", "mobile": "2", "address": "B", "city": "D", "state": "S", "pincode": "2" },
        "package": { "weight": 1 },
        "payment": { "declared_value": 50 }
      }
    ]
  }' | jq .

# Poll batch (replace BATCH_ID)
# curl -s "$BASE_URL/api/v1/orders/bulk/BATCH_ID" | jq .
