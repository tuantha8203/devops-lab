# Plan 11 · Health check: liveness, readiness, startup

**Phần 4. Kubernetes**

**Mục tiêu:** Giải thích được từng loại probe, và tận mắt thấy điều gì xảy ra khi từng loại thất bại.

## Làm gì

- [x] Thêm đủ ba probe cho `orders` và `payments`
- [x] Đặt requests và limits cho CPU, bộ nhớ. Plan 23 và 24 cần chỗ này
- [x] Thêm `preStop` chờ vài giây để rolling update không rơi request
- [x] Làm lần lượt 4 thử nghiệm ở dưới, vừa làm vừa mở `kubectl get pods -w`
- [x] Ghi lại kết quả thấy được

## Hiểu trước khi làm

**Health check** là câu hỏi được gửi định kỳ để biết service có ổn không, vì process còn sống chưa chắc còn phục vụ được. Docker chỉ hỏi rồi đánh dấu `unhealthy`. Kubernetes tách thành ba câu hỏi, mỗi câu có một hành động riêng:

| | Startup | Liveness | Readiness |
| --- | --- | --- | --- |
| Câu hỏi | khởi động xong chưa? | có cần khởi động lại không? | có nên gửi request tới không? |
| Khi thất bại | quá số lần cho phép thì khởi động lại container | khởi động lại container | ngừng gửi request, **không** khởi động lại |
| Khi nào chạy | lúc khởi động, xong thì thôi | suốt đời container, sau startup | suốt đời container, sau startup |
| Trong dự án này | `/health/live`, cho chờ lâu | `/health/live`, chỉ kiểm tra process | `/health/ready`, có kiểm tra database |

- **Liveness không gọi database:** database chậm vài giây là mọi pod cùng bị khởi động lại, lỗi nhỏ thành sự cố lớn. Khởi động lại app cũng không làm database khỏe lên.
- **Readiness của `orders` không gọi `payments`:** `payments` hỏng thì khách vẫn phải xem được đơn cũ.

## Bốn thử nghiệm

| Làm gì | Phải thấy |
| --- | --- |
| Tắt database | `orders` thành `0/1`, số lần restart **không** tăng. Bật lại thì tự về `1/1` |
| Làm treo process của một pod (`kill -STOP` từ node) | liveness thất bại, số lần restart tăng 1 |
| Cho app khởi động chậm 30 giây, bỏ startup probe | pod bị giết khi chưa kịp khởi động xong, lặp lại mãi |
| Như trên, thêm lại startup probe | pod khởi động xong bình thường |

## File tạo hoặc sửa

`infra/k8s/orders.yaml`, `infra/k8s/payments.yaml`, `docs/ghi-chu/health-check.md`

## Xong khi

- [x] Cả 4 thử nghiệm ra đúng như bảng
- [x] Gửi request liên tục trong lúc `kubectl rollout restart`: không có request lỗi. Kết nối mới: 0 lỗi. Kết nối dùng lại: sót 2 lỗi trong khoảng 73.000 request, xem [ghi chú](../ghi-chu/health-check.md)
- [x] Vì sao liveness không được gọi database: database chết thì mọi pod cùng bị khởi động lại, mà database vẫn không khỏe lên

**Commit:** `infra: thêm probe cho orders và payments`

---

← [Plan 10](10-k8s-app.md) · [Mục lục](README.md) · [Plan 12](12-gateway.md) →
