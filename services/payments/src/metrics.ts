import { metrics } from "@opentelemetry/api";

// Tên metric và label theo quy ước chung của OpenTelemetry. Không đưa mã đơn hay mã khách vào
// label: mỗi giá trị khác nhau là một chuỗi số liệu riêng, Prometheus sẽ hết bộ nhớ.

// Đơn vị là giây. Thêm mốc 15 để còn phân biệt được request chờ quá 10 giây.
const DURATION_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.25, 0.5, 0.75, 1, 2.5, 5, 7.5, 10, 15];

export function createRequestMetrics() {
  const duration = metrics.getMeter("app").createHistogram("http.server.request.duration", {
    description: "Thời gian xử lý một request",
    unit: "s",
    advice: { explicitBucketBoundaries: DURATION_BUCKETS },
  });

  // route là mẫu đường dẫn như /orders/:id, không phải đường dẫn thật.
  return (method: string, route: string | undefined, status: number, durationMs: number): void => {
    duration.record(durationMs / 1000, {
      "http.request.method": method,
      "http.route": route ?? "unknown",
      "http.response.status_code": status,
    });
  };
}
