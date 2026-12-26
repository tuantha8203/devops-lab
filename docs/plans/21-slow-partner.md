# Plan 21 · Sự cố 1: dịch vụ ngoài bị chậm

**Phần 9. Hiệu năng: giả lập, đo, tìm, sửa**

**Mục tiêu:** Từ một request chậm, chỉ ra được là do đối tác, rồi sửa để user không phải chờ.

## Làm gì

- [ ] Viết script k6 nhỏ, gửi đều một số request mỗi giây. Chạy k6 bằng Docker, không cần cài
- [ ] Đo lúc bình thường, chụp lại p50, p95, p99
- [ ] **Giả lập:** đặt `PARTNER_DELAY_MS=3000`
- [ ] **Tìm:** đi theo ba bước ở dưới
- [ ] **Sửa:** hạ `PAYMENTS_TIMEOUT_MS` xuống 1 giây. Hết giờ thì trả `202`, đơn giữ trạng thái `pending`
- [ ] **Đo lại** đúng cách cũ, ghi hai con số cạnh nhau

## Cách tìm

| Bước | Nhìn vào | Phải thấy |
| --- | --- | --- |
| 1 | Dashboard | latency tăng, CPU **thấp**: service đang chờ chứ không phải đang tính |
| 2 | Trace của một request chậm | span gọi đối tác trong `payments` dài 3 giây, span database rất ngắn |
| 3 | Log theo trace ID | `payments` ghi lời gọi đối tác mất 3000 ms |

Hết giờ không có nghĩa là chưa trừ tiền: đối tác có thể vẫn xử lý xong. Vì vậy đơn để `pending`, không ghi `failed` và không tự gọi lại.

Mọi thay đổi cấu hình phải sửa trong `devops-lab-gitops`. Sửa bằng `kubectl` thì Argo CD sẽ đưa về như cũ.

## File tạo hoặc sửa

`loadtest/orders.js`, `services/orders/src/`, `docs/ghi-chu/su-co.md`

## Xong khi

- [ ] Có ảnh trace chỉ rõ span gọi đối tác chiếm gần hết thời gian
- [ ] Sau khi sửa: đối tác vẫn chậm 3 giây, nhưng p95 của `POST /orders` chỉ còn khoảng 1 giây

**Commit:** `fix(orders): không để user chờ đối tác chậm`

---

← [Plan 20](20-dashboard.md) · [Mục lục](README.md) · [Plan 22](22-missing-index.md) →
