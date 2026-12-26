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
