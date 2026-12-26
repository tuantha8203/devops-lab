// Tăng tải dần trong 1 phút, giữ 3 phút, giảm trong 1 phút. Dùng để xem HPA thêm bớt pod.
//
// docker run --rm --network host --add-host shop.localhost:127.0.0.1 \
//   -v "$PWD/loadtest:/loadtest:ro" grafana/k6:2.4.0 run /loadtest/ramp.js
//
// Chỉnh bằng -e, ví dụ: run -e RATE=200 -e HOLD=5m /loadtest/ramp.js
import http from "k6/http";
import { check } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://shop.localhost";
const RATE = Number(__ENV.RATE || 400);

export const options = {
  scenarios: {
    ramp: {
      executor: "ramping-arrival-rate",
      startRate: 5,
      timeUnit: "1s",
      stages: [
        { target: RATE, duration: __ENV.RAMP || "1m" },
        { target: RATE, duration: __ENV.HOLD || "3m" },
        { target: 5, duration: __ENV.RAMP || "1m" },
      ],
      preAllocatedVUs: 200,
    },
  },
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
};

export default function () {
  const res = http.get(`${BASE_URL}/orders?customer_id=cus_k6`, { timeout: "10s", tags: { name: "GET /orders" } });
  check(res, { "trả 200": (r) => r.status === 200 });
}
