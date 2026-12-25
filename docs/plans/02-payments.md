# Plan 02 · Service payments

**Phần 1. App mẫu**

**Mục tiêu:** Có service nhỏ giả lập việc gọi đối tác thanh toán, chỉnh được độ chậm và tỉ lệ lỗi để dùng khi giả lập sự cố.

## Làm gì

- [ ] `POST /charges` nhận mã đơn và số tiền, trả về kết quả thanh toán
- [ ] Đọc biến môi trường `PARTNER_DELAY_MS` và `PARTNER_ERROR_RATE` để giả lập đối tác chậm hoặc lỗi
- [ ] `GET /health/live` và `GET /health/ready`
- [ ] Ghi log dạng JSON ra stdout
- [ ] Xử lý `SIGTERM` để tắt êm

## File tạo hoặc sửa

`services/payments/src/`

## Xong khi

- [ ] Gọi `POST /charges` bằng `curl` thành công
- [ ] Đặt `PARTNER_DELAY_MS=1000` thì request mất khoảng 1 giây
- [ ] Đặt `PARTNER_ERROR_RATE=1` thì mọi request đều lỗi

**Commit:** `feat(payments): thêm service giả lập thanh toán`

---

← [Plan 01](01-repo.md) · [Mục lục](README.md) · [Plan 03](03-orders.md) →
