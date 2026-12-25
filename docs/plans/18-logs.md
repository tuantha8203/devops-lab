# Plan 18 · Log: Elasticsearch

**Phần 8. Observability**

**Mục tiêu:** Tìm log của mọi pod ở một chỗ, kể cả pod đã chết.

## Làm gì

- [ ] Cài Elasticsearch **8.x** (từ 8.16) chạy một node, đặt heap nhỏ. Chưa dùng 9.x vì tài liệu Jaeger mới ghi hỗ trợ 7.x và 8.x
- [ ] Chạy thêm một Collector dạng DaemonSet, mỗi node một pod, đọc log của container rồi gửi vào Elasticsearch
- [ ] Log có đủ trường: service, level, phiên bản, `duration_ms`
- [ ] Thêm Elasticsearch làm data source của Grafana, không cài Kibana cho nhẹ máy
- [ ] Tự xóa log cũ hơn vài ngày

## File tạo hoặc sửa

`infra/logging/` ở repo `devops-lab-gitops`

## Xong khi

- [ ] Lọc được request có `duration_ms > 1000` trong Grafana
- [ ] Xóa một pod, vẫn đọc được log cũ của nó

**Commit:** `feat: gom log vào Elasticsearch`

---

← [Plan 17](17-metrics.md) · [Mục lục](README.md) · [Plan 19](19-tracing.md) →
