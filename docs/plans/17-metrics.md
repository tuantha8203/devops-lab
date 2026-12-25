# Plan 17 · Metrics: OpenTelemetry, Prometheus, Grafana

**Phần 8. Observability**

**Mục tiêu:** Xem được số request, tỉ lệ lỗi và latency của từng service.

## Làm gì

- [x] Cài Prometheus, Grafana và OpenTelemetry Collector qua Argo CD. Đặt giới hạn bộ nhớ, chỉ giữ dữ liệu vài ngày
- [x] Gắn OpenTelemetry vào hai service: histogram cho thời gian xử lý request, gauge cho số kết nối đang dùng trong connection pool
- [x] App gửi về Collector, Prometheus lấy số liệu từ Collector
- [x] Gắn tên pod vào số liệu, nếu không số của các pod sẽ đè lên nhau
- [x] Không dùng mã đơn hay mã khách làm label

## Đường đi của dữ liệu trong phần 8

```text
orders, payments
   ├─ metrics → Collector → Prometheus    ─┐
   ├─ trace   → Collector → Jaeger        ─┼→ Grafana
   └─ stdout  → Collector → Elasticsearch ─┘
```

Jaeger cũng lưu trace vào Elasticsearch, nên chỉ phải chạy một nơi lưu.

## File tạo hoặc sửa

`services/*/src/`, `infra/monitoring/` ở repo `devops-lab-gitops`

## Xong khi

- [x] Truy vấn PromQL ra đúng số request vừa gửi
- [x] Tính được p95 của `POST /orders`
- [x] Thấy được CPU, bộ nhớ và throttling của từng pod

**Commit:** `feat: thêm metrics cho orders và payments`

---

← [Plan 16](16-vault.md) · [Mục lục](README.md) · [Plan 18](18-logs.md) →
