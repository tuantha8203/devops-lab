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

export interface PoolStats {
  used: number;
  idle: number;
  waiting: number;
  max: number;
}

// Pool đầy thì request phải xếp hàng chờ kết nối, dù CPU và database vẫn rảnh.
export function observePool(read: () => PoolStats): { connectionFailed: () => void; stop: () => void } {
  const meter = metrics.getMeter("app");
  const count = meter.createObservableGauge("db.client.connection.count", {
    description: "Số kết nối trong pool, theo trạng thái used hoặc idle",
  });
  const max = meter.createObservableGauge("db.client.connection.max", {
    description: "Số kết nối tối đa của pool",
  });
  const pending = meter.createObservableGauge("db.client.connection.pending_requests", {
    description: "Số truy vấn đang chờ tới lượt lấy kết nối",
  });
  const failures = meter.createCounter("db.client.connection.failures", {
    description: "Số lần không dùng được database: mất kết nối hoặc chờ quá lâu",
  });
  // Có sẵn số 0, để lần lỗi đầu tiên cũng tính được mức tăng.
  failures.add(0);

  const instruments = [count, max, pending];
  const observe: Parameters<typeof meter.addBatchObservableCallback>[0] = (result) => {
    const pool = read();
    result.observe(count, pool.used, { "db.client.connection.state": "used" });
    result.observe(count, pool.idle, { "db.client.connection.state": "idle" });
    result.observe(max, pool.max);
    result.observe(pending, pool.waiting);
  };
  meter.addBatchObservableCallback(observe, instruments);

  return {
    connectionFailed: () => failures.add(1),
    stop: () => meter.removeBatchObservableCallback(observe, instruments),
  };
}
