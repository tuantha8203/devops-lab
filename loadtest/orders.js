// Gửi đều một số request tạo đơn mỗi giây, rồi in p50, p95, p99.
//
// docker run --rm --network host --add-host shop.localhost:127.0.0.1 \
//   -v "$PWD/loadtest:/loadtest:ro" grafana/k6:2.4.0 run /loadtest/orders.js
//
// Chỉnh bằng -e, ví dụ: run -e RATE=10 -e DURATION=2m /loadtest/orders.js
import http from "k6/http";
import { check } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://shop.localhost";
const RATE = Number(__ENV.RATE || 5);

export const options = {
  scenarios: {
    // Gửi đều theo giờ, không chờ request trước xong. Nếu chờ thì server càng chậm
    // càng nhận ít request, và kết quả đo đẹp hơn thực tế.
    create_orders: {
      executor: "constant-arrival-rate",
      rate: RATE,
      timeUnit: "1s",
      duration: __ENV.DURATION || "1m",
      // Đủ cho trường hợp mỗi request mất 10 giây.
      preAllocatedVUs: RATE * 10,
    },
  },
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
};

export default function () {
  const res = http.post(`${BASE_URL}/orders`, JSON.stringify({ customer_id: "cus_k6", amount: 150000 }), {
    headers: { "content-type": "application/json" },
    tags: { name: "POST /orders" },
  });
  check(res, {
    "201: đã thanh toán": (r) => r.status === 201,
    "201 hoặc 202: đã nhận đơn": (r) => r.status === 201 || r.status === 202,
  });
}
