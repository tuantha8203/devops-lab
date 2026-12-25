# Health check: kết quả thử nghiệm

Đo trên cluster kind 3 node, `orders` và `payments` mỗi service 2 pod. Lý thuyết nằm ở [plan 11](../plans/11-health-check.md).

## Cấu hình

| Probe | Gọi | Bao lâu thì kết luận hỏng | Khi hỏng |
| --- | --- | --- | --- |
| startup | `/health/live` | 30 lần × 2 giây = 60 giây | khởi động lại |
| liveness | `/health/live` | 3 lần × 10 giây, khoảng 30 giây | khởi động lại |
| readiness | `/health/ready` | 2 lần × 5 giây, khoảng 10 giây | ngừng nhận request |

Readiness nhanh hơn liveness là có chủ ý: ngừng gửi request thì vô hại nên làm sớm, còn khởi động lại thì cắt ngang việc đang làm nên phải chắc mới làm.

## Bốn thử nghiệm

| Làm gì | Thấy gì |
| --- | --- |
| Tắt database 60 giây | hai pod `orders` thành `0/1`, restart vẫn là 0. Bật lại thì tự về `1/1` |
| Treo process của một pod | giây 13: pod ngừng nhận request. Giây 59: đã khởi động lại xong, restart = 1. Pod còn lại không bị gì |
| App khởi động mất 30 giây, không có startup probe | liveness giết app trước khi kịp chạy xong, cứ khoảng 1 phút một lần |
| Như trên, có startup probe | chạy lên bình thường, restart = 0 |

Process bị treo mất gần 1 phút mới khởi động lại xong, vì nó không phản ứng với lệnh tắt nên Kubernetes phải chờ hết 30 giây rồi mới giết hẳn.

## Deploy lại khi đang có request

20 luồng gửi liên tục trong 45 giây, giữa chừng chạy `kubectl rollout restart` cho cả hai service:

| | Kết nối mới cho mỗi request | Dùng lại kết nối cũ |
| --- | --- | --- |
| Chưa có probe | 163 lỗi / 13.373 | 37 lỗi / 29.230 |
| Có probe và `preStop`, lần 1 | 0 lỗi / 22.744 | 2 lỗi / 36.800 |
| Có probe và `preStop`, lần 2 | 0 lỗi / 22.779 | 0 lỗi / 36.913 |

- **Readiness** giữ pod cũ lại cho tới khi pod mới thật sự sẵn sàng.
- **`preStop`** cho pod cũ chạy thêm 5 giây, đủ để cả cluster biết mà ngừng gửi request tới.
- **2 lỗi còn sót:** app đóng một kết nối cũ đúng lúc bên kia vừa gửi request vào. `preStop` không chặn được trường hợp này.

## Cấu hình sai không còn làm sập service

Bỏ biến `RECEIPT_SECRET` rồi deploy: ở plan 10, cả hai pod cũ bị thay bằng pod lỗi và `orders` sập. Lần này pod mới cũng `CrashLoopBackOff`, nhưng không bao giờ sẵn sàng, nên hai pod cũ được giữ lại và vẫn phục vụ.
