# Sự cố hiệu năng: đo, tìm, sửa

Đo trên cluster kind. Mỗi sự cố chạy trên một cặp `orders`, `payments` riêng, mỗi service 1 pod, dựng từ cùng Helm chart với prod, để prod không bị ảnh hưởng.

## Sự cố 1: dịch vụ ngoài bị chậm

Bài tập ở [plan 21](../plans/21-slow-partner.md). Tải: [`loadtest/orders.js`](../../loadtest/orders.js), 5 request mỗi giây trong 90 giây.

| `POST /orders` | p50 | p95 | p99 | Khách nhận được |
| --- | --- | --- | --- | --- |
| Bình thường | 5 ms | 7 ms | 12 ms | `201`, đã thanh toán |
| Đối tác chậm 3 giây, chưa sửa | 3,00 s | 3,00 s | 3,01 s | `201`, đã thanh toán |
| Đối tác chậm 3 giây, đã sửa | 1,00 s | 1,00 s | 1,01 s | `202`, đơn `pending` |

### Tìm nguyên nhân

1. **Dashboard:** latency tăng vọt nhưng CPU chỉ khoảng 4% limit, không có lỗi 5xx. Service đang chờ, không phải đang tính.
2. **Trace:** gần hết 3 giây nằm ở span `partner.charge` trong `payments`. Hai câu database cộng lại chưa tới 2 ms.
3. **Log theo trace ID:** `payments` ghi `đối tác xử lý xong`, `duration_ms: 3001`.

![Trace trước khi sửa: partner.charge chiếm cả 3 giây](anh/su-co-1-truoc.png)

### Sửa

- Hạ `PAYMENTS_TIMEOUT_MS` từ 10 giây xuống 1 giây.
- Hết giờ thì trả `202` kèm đơn `pending`, thay vì lỗi `504`.
- Không ghi `failed` và không tự gọi lại, vì hết giờ không có nghĩa là chưa trừ tiền.

Trace sau khi sửa cho thấy đúng điều đó: `orders` trả lời sau 1 giây, còn đối tác vẫn chạy tiếp và xử lý xong ở giây thứ 3.

![Trace sau khi sửa: khách chỉ chờ 1 giây, partner.charge vẫn chạy đủ 3 giây](anh/su-co-1-sau.png)

### Còn thiếu gì

- **Đơn `pending` chưa có ai xử lý tiếp.** Cả 451 đơn đo sau khi sửa đều dừng ở `pending`. Hệ thống thật cần một việc chạy nền hỏi lại đối tác, hoặc đối tác tự báo kết quả về. Dự án này không làm phần đó.
- **`202` không tính là lỗi**, nên biểu đồ Errors vẫn là 0% dù không đơn nào được thanh toán ngay. Dấu hiệu là latency của `POST /orders` đứng ở mức timeout, và log `payments_timeout`.
- **`payments` không đếm request bị `orders` ngắt giữa chừng**, nên biểu đồ của nó trống trong lúc sự cố. Phải nhìn từ phía `orders`.

### Vì sao dashboard khác với k6

Dashboard báo p95 khoảng 4,9 giây khi thực tế là 3 giây, và 2,4 giây khi thực tế là 1 giây. Prometheus chỉ biết request rơi vào khoảng nào, ví dụ từ 2,5 tới 5 giây, rồi ước lượng trong khoảng đó. Dashboard dùng để thấy **có** vấn đề, muốn con số chính xác thì xem k6 hoặc trace.

## Sự cố 2: database thiếu index

Bài tập ở [plan 22](../plans/22-missing-index.md). Tải: [`loadtest/list-orders.js`](../../loadtest/list-orders.js), mỗi request hỏi một khách ngẫu nhiên. Database riêng có 1 triệu đơn của 10.000 khách, giới hạn 1 CPU và 512 MB.

| `GET /orders?customer_id=...` | | p50 | p95 | p99 | Lỗi |
| --- | --- | --- | --- | --- | --- |
| 10 request/giây | chưa có index | 28 ms | 35 ms | 46 ms | 0% |
| | có index | 2 ms | 3 ms | 4 ms | 0% |
| 30 request/giây | chưa có index | 5,00 s | 6,17 s | 6,57 s | **59%** |
| | có index | 2 ms | 3 ms | 4 ms | 0% |

Tải chỉ tăng 3 lần mà p95 tăng gần 180 lần. Ở 10 request/giây, database vẫn theo kịp nên câu truy vấn tệ này không ai để ý. Ở 30 request/giây thì nó hết CPU, request tới nhanh hơn xử lý, và hàng chờ dài mãi.

### Tìm nguyên nhân

1. **Dashboard:** latency và lỗi 5xx tăng, nhưng CPU của `orders` chưa tới 10% limit. Connection pool chạm trần 10/10, khoảng 150 request phải chờ. Nghẽn ở phía sau `orders`.
2. **Trace của một request 6,4 giây:** 5 giây chờ mượn kết nối (`pg-pool.connect`), 1,4 giây chạy câu `SELECT`. Chờ kết nối chỉ là hậu quả: các câu `SELECT` chậm đang giữ hết kết nối.
3. **`EXPLAIN ANALYZE` câu đó:** `Parallel Seq Scan`, đọc cả 1 triệu dòng để lấy 21 dòng.

![Dashboard: đợt tải đầu chưa có index, đợt sau đã có](anh/su-co-2-dashboard.png)

![Trace trước khi sửa: chờ kết nối 5 giây, chạy SELECT 1,4 giây](anh/su-co-2-truoc.png)

### Sửa

Migration [`002_orders_customer_id_idx.sql`](../../services/orders/migrations/002_orders_customer_id_idx.sql) tạo index `(customer_id, created_at DESC, id DESC)`. Ngoài `customer_id`, index có thêm hai cột theo đúng thứ tự mà API trả về, nên PostgreSQL đọc đúng 21 dòng đầu, không phải sắp xếp.

| `EXPLAIN ANALYZE` | Cách đọc | Số trang đọc | Thời gian |
| --- | --- | --- | --- |
| Trước | `Parallel Seq Scan` + `Sort` | 16.222 | 71 ms |
| Sau | `Index Scan` | 24 | 0,2 ms |

- **Không chặn ghi:** `CREATE INDEX CONCURRENTLY` chạy 2,4 giây trong lúc có 5 đơn mới mỗi giây, cả 150 đơn đều tạo được.
- **Cái giá:** index chiếm thêm 55 MB cho bảng 126 MB, và mỗi lần ghi phải cập nhật thêm index.

### Những cách không giúp gì

Phần này suy ra từ số liệu ở trên, chưa đo riêng.

- **Thêm pod `orders`:** chỗ nghẽn là CPU của database. Thêm pod là thêm kết nối cùng tranh nhau 1 CPU đó.
- **Tăng `DB_POOL_MAX`:** request chuyển từ chờ kết nối sang chờ CPU, tổng thời gian không giảm.

### Lỗi phát hiện thêm

Hai migration chạy cùng lúc thì deadlock và để lại index hỏng. Lần chạy sau đứng đợi bằng `pg_advisory_lock`, tức là một câu lệnh đang mở, còn `CONCURRENTLY` lại phải chờ các câu lệnh đang mở kết thúc. Đã đổi sang hỏi khóa mỗi nửa giây bằng `pg_try_advisory_lock`, có test kèm theo.
