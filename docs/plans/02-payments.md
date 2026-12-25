# Plan 02 · Service payments

**Phần 1. App mẫu**

**Mục tiêu:** Có service nhỏ giả lập việc gọi đối tác thanh toán, chỉnh được độ chậm và tỉ lệ lỗi để dùng khi giả lập sự cố.

## Làm gì

- [x] `POST /charges` nhận mã đơn và số tiền, trả về kết quả thanh toán
- [x] Đọc biến môi trường `PARTNER_DELAY_MS` và `PARTNER_ERROR_RATE` để giả lập đối tác chậm hoặc lỗi
- [x] `GET /health/live` và `GET /health/ready`
- [x] Ghi log dạng JSON ra stdout
- [x] Xử lý `SIGTERM` để tắt êm

## File tạo hoặc sửa

`services/payments/src/`

## Xong khi

- [x] Gọi `POST /charges` bằng `curl` thành công
- [x] Đặt `PARTNER_DELAY_MS=1000` thì request mất khoảng 1 giây
- [x] Đặt `PARTNER_ERROR_RATE=1` thì mọi request đều lỗi

**Commit:** `feat(payments): thêm service giả lập thanh toán`

---

← [Plan 01](01-repo.md) · [Mục lục](README.md) · [Plan 03](03-orders.md) →
