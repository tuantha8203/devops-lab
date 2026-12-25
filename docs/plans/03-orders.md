# Plan 03 · Service orders

**Phần 1. App mẫu**

**Mục tiêu:** Có service chính: nhận đơn hàng, lưu PostgreSQL và gọi sang `payments`. Ba chỗ chậm của phần 9 được cài sẵn ở đây.

## Làm gì

- [ ] `POST /orders`: tạo đơn, gọi `payments`, cập nhật trạng thái `pending`, `paid` hoặc `failed`
- [ ] `GET /orders/:id` và `GET /orders?customer_id=...` (có phân trang)
- [ ] `GET /orders/:id/receipt`: tạo biên lai
- [ ] Migration là một lệnh riêng (`npm run migrate`), app **không** tự chạy migration khi khởi động
- [ ] `/health/live` không gọi database, `/health/ready` có gọi database
- [ ] Database mất kết nối thì app không được chết theo; nhận `SIGTERM` thì tắt êm
- [ ] Script tạo dữ liệu mẫu (`npm run seed`), chỉnh được số dòng

## Ba chỗ chậm cố tình để lại

Để nguyên tới phần 9 mới sửa:

| Chỗ | Cài thế nào | Sửa ở |
| --- | --- | --- |
| Gọi `payments` | timeout đọc từ `PAYMENTS_TIMEOUT_MS`, để dài 10 giây | Plan 22 |
| `GET /orders?customer_id=...` | cột `customer_id` không có index | Plan 23 |
| `GET /orders/:id/receipt` | tính toán nặng, chạy đồng bộ ở mỗi request | Plan 24 |

## File tạo hoặc sửa

`services/orders/src/`, `services/orders/migrations/001_init.sql`

## Xong khi

- [ ] Tạo một đơn bằng `curl`, đọc lại được đơn đó
- [ ] Tắt database: `/health/live` vẫn trả 200, `/health/ready` báo lỗi. Bật lại thì app tự hồi phục
- [ ] Tắt `payments`: `POST /orders` trả lỗi rõ ràng

**Commit:** `feat(orders): thêm service đơn hàng`

---

← [Plan 02](02-payments.md) · [Mục lục](README.md) · [Plan 04](04-test.md) →
