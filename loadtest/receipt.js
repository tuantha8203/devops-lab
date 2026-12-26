// Xem biên lai, tăng dần số request tới mức RATE rồi giữ nguyên. Cùng lúc đó vẫn có khách
// xem đơn (GET /orders/:id), để biết route nhẹ có bị vạ lây không.
//
// docker run --rm --network host --add-host shop.localhost:127.0.0.1 \
//   -v "$PWD/loadtest:/loadtest:ro" grafana/k6:2.4.0 run /loadtest/receipt.js
//
// Chỉnh bằng -e, ví dụ: run -e RATE=20 /loadtest/receipt.js
import http from "k6/http";
import { check } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://shop.localhost";
const RATE = Number(__ENV.RATE || 8);

export const options = {
  scenarios: {
    receipt: {
      executor: "ramping-arrival-rate",
      exec: "receipt",
      startRate: 1,
      timeUnit: "1s",
      stages: [
        { target: RATE, duration: "1m" },
        { target: RATE, duration: "1m" },
      ],
      preAllocatedVUs: RATE * 12,
    },
    order: {
      executor: "constant-arrival-rate",
      exec: "order",
      rate: 2,
      timeUnit: "1s",
      duration: "2m",
      preAllocatedVUs: 24,
    },
  },
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
  // Không đặt mục tiêu gì, chỉ để k6 in riêng số liệu của từng route.
  thresholds: {
    "http_req_duration{name:GET /orders/:id/receipt}": ["max>=0"],
    "http_req_duration{name:GET /orders/:id}": ["max>=0"],
  },
};

// Tạo sẵn vài đơn đã thanh toán để xem biên lai.
export function setup() {
  const body = JSON.stringify({ customer_id: "cus_k6", amount: 150000 });
  const params = { headers: { "content-type": "application/json" }, tags: { name: "setup" } };
  return Array.from({ length: 10 }, () => http.post(`${BASE_URL}/orders`, body, params))
    .filter((r) => r.status === 201)
    .map((r) => r.json("id"));
}

const pick = (ids) => ids[Math.floor(Math.random() * ids.length)];

export function receipt(ids) {
  const res = http.get(`${BASE_URL}/orders/${pick(ids)}/receipt`, {
    timeout: "10s",
    tags: { name: "GET /orders/:id/receipt" },
  });
  check(res, { "biên lai trả 200": (r) => r.status === 200 });
}

export function order(ids) {
  const res = http.get(`${BASE_URL}/orders/${pick(ids)}`, { timeout: "10s", tags: { name: "GET /orders/:id" } });
  check(res, { "đơn hàng trả 200": (r) => r.status === 200 });
}
