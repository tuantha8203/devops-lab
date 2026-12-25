# Plan 19 · Tracing: Jaeger

**Phần 8. Observability**

**Mục tiêu:** Nhìn một request thấy ngay thời gian nằm ở `orders`, `payments` hay database.

## Làm gì

- [ ] Cài Jaeger, lưu vào Elasticsearch của plan 18, tự xóa trace cũ
- [ ] Bật trace cho HTTP và PostgreSQL trong hai service, gửi về Collector
- [ ] Tạo thêm span cho hai đoạn cần nhìn riêng: gọi đối tác ở `payments`, tạo biên lai ở `orders`
- [ ] Ghi trace ID vào mọi dòng log
- [ ] Thêm Jaeger vào Grafana. Từ dòng log bấm sang trace bằng data link; chiều ngược lại thì tìm log theo trace ID

## File tạo hoặc sửa

`services/*/src/`, `infra/tracing/` ở repo `devops-lab-gitops`

## Xong khi

- [ ] Một `POST /orders` hiện ra một trace có đủ `orders`, `payments` và database
- [ ] Từ một dòng log mở được đúng trace của request đó
- [ ] Từ một trace tìm được log của cả hai service

**Commit:** `feat: thêm distributed tracing`

---

← [Plan 18](18-logs.md) · [Mục lục](README.md) · [Plan 20](20-dashboard.md) →
