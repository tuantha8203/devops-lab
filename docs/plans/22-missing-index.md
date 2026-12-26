# Plan 22 · Sự cố 2: database thiếu index

**Phần 9. Hiệu năng: giả lập, đo, tìm, sửa**

**Mục tiêu:** Từ một request chậm, chỉ ra được câu truy vấn gây chậm, rồi sửa bằng index.

## Làm gì

- [x] Tạo khoảng 1 triệu đơn mẫu bằng `npm run seed`
- [x] **Giả lập:** gửi đều request `GET /orders?customer_id=...` với nhiều khách khác nhau
- [x] **Tìm:** đi theo ba bước ở dưới
- [x] **Sửa:** thêm migration tạo index cho `customer_id`, dùng `CREATE INDEX CONCURRENTLY` để không khóa ghi. Lệnh này không chạy được trong transaction
- [x] **Đo lại** đúng cách cũ, ghi hai con số cạnh nhau

## Cách tìm

| Bước | Nhìn vào | Phải thấy |
| --- | --- | --- |
| 1 | Dashboard | latency của `GET /orders` tăng, CPU của `orders` thấp, connection pool đầy dần |
| 2 | Trace của một request chậm | span `SELECT` chiếm gần hết thời gian |
| 3 | `EXPLAIN ANALYZE` câu truy vấn đó | `Seq Scan`: đọc cả bảng để lấy vài dòng |

Thêm pod `orders` lúc này không giúp gì, vì chỗ nghẽn là database.

## File tạo hoặc sửa

`services/orders/migrations/`, `loadtest/list-orders.js`, `docs/ghi-chu/su-co.md`

## Xong khi

- [x] `EXPLAIN ANALYZE` trước là `Seq Scan`, sau là quét bằng index
- [x] p95 giảm rõ, thấy được trên dashboard

**Commit:** `perf(orders): thêm index cho customer_id`

---

← [Plan 21](21-slow-partner.md) · [Mục lục](README.md) · [Plan 23](23-cpu.md) →
