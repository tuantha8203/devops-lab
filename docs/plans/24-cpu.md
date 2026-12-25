# Plan 24 · Sự cố 3: hết CPU

**Phần 9. Hiệu năng: giả lập, đo, tìm, sửa**

**Mục tiêu:** Từ một request chậm, chỉ ra được đoạn code tốn CPU, rồi sửa.

## Làm gì

- [ ] **Giả lập:** gửi đều request `GET /orders/:id/receipt`, tăng dần tới khi CPU chạm limit
- [ ] **Tìm:** đi theo ba bước ở dưới
- [ ] **Sửa:** bỏ phần tính lại ở mỗi request, chỉ tính một lần rồi dùng lại
- [ ] **Đo lại** đúng cách cũ, ghi hai con số cạnh nhau

## Cách tìm

| Bước | Nhìn vào | Phải thấy |
| --- | --- | --- |
| 1 | Dashboard | latency tăng ở **mọi** route của `orders`, CPU sát limit, throttling tăng |
| 2 | Trace của một request chậm | span tạo biên lai dài, bên trong không có lời gọi ra ngoài nào |
| 3 | Code của span đó | tính toán nặng chạy đồng bộ, chặn cả các request khác vì Node.js chạy JavaScript trên một thread |

## So sánh ba sự cố

| | Dịch vụ ngoài chậm | Thiếu index | Hết CPU |
| --- | --- | --- | --- |
| CPU của `orders` | thấp | thấp | sát limit |
| Span dài nhất | gọi đối tác | `SELECT` | code của chính `orders` |
| Thêm pod có giúp không | không | không, còn có thể tệ hơn | có |
| Cách sửa | timeout ngắn, không bắt user chờ | thêm index | sửa code, hoặc thêm pod |

## File tạo hoặc sửa

`services/orders/src/`, `loadtest/receipt.js`, `docs/ghi-chu/su-co.md`

## Xong khi

- [ ] Có ảnh dashboard lúc CPU chạm limit và bị throttling
- [ ] Sau khi sửa: cùng mức tải, CPU và p95 đều giảm rõ
- [ ] Tự điền được bảng so sánh ba sự cố ở dưới mà không nhìn lại

**Commit:** `perf(orders): bỏ tính toán lặp lại khi tạo biên lai`

---

← [Plan 23](23-missing-index.md) · [Mục lục](README.md) · [Plan 25](25-hpa.md) →
