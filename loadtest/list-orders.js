// Xem danh sách đơn của nhiều khách khác nhau, rồi in p50, p95, p99.
// Cần dữ liệu mẫu trước: node dist/seed.js 1000000, tạo ra khách từ cus_1 tới cus_10000.
//
// docker run --rm --network host --add-host shop.localhost:127.0.0.1 \
//   -v "$PWD/loadtest:/loadtest:ro" grafana/k6:2.4.0 run /loadtest/list-orders.js
//
// Chỉnh bằng -e, ví dụ: run -e RATE=10 -e DURATION=2m /loadtest/list-orders.js
import http from "k6/http";
import { check } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://shop.localhost";
const RATE = Number(__ENV.RATE || 20);
const CUSTOMERS = Number(__ENV.CUSTOMERS || 10000);

export const options = {
  scenarios: {
    list_orders: {
      executor: "constant-arrival-rate",
      rate: RATE,
      timeUnit: "1s",
      duration: __ENV.DURATION || "1m",
      preAllocatedVUs: RATE * 10,
    },
  },
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
};

export default function () {
  const customer = `cus_${1 + Math.floor(Math.random() * CUSTOMERS)}`;
  const res = http.get(`${BASE_URL}/orders?customer_id=${customer}`, { tags: { name: "GET /orders" } });
  check(res, { "200: có danh sách đơn": (r) => r.status === 200 && r.json("orders").length > 0 });
}
