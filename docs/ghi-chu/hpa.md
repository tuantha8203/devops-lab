# HPA: tự thêm bớt pod theo tải

Bài tập ở [plan 24](../plans/24-hpa.md). Tải: [`loadtest/ramp.js`](../../loadtest/ramp.js), tăng dần tới 400 request `GET /orders` mỗi giây trong 1 phút, giữ 3 phút, giảm trong 1 phút.

Đo trên một bản `orders` riêng, dựng từ cùng Helm chart với prod nhưng hạ limit CPU từ 500m xuống 100m mỗi pod. Với limit của prod, hai pod chịu 600 request mỗi giây vẫn chỉ mất 1,5 ms nên không thấy được nghẽn.

## Kết quả

| | p50 | p95 | p99 | CPU so với limit lúc giữ tải | Lỗi |
| --- | --- | --- | --- | --- | --- |
| HPA từ 2 tới 6 pod | 1,2 ms | 1,9 ms | 78 ms | giảm từ 90% xuống khoảng 50% | 0% |
| Tối đa 2 pod | 1,1 ms | 89 ms | 456 ms | gần 100% suốt đợt tải | 0% |

**Có HPA:** p99 vọt lên hơn 100 ms khi hai pod sắp hết CPU, rồi về lại 5 ms sau khi có đủ 5 pod.

![Có HPA: số pod tăng 2, 3, 5 và p99 giảm trở lại](anh/hpa-6-pod.png)

**Tối đa 2 pod:** CPU nằm sát 100%, latency tăng vọt nhiều lần cho tới khi hết tải.

![Tối đa 2 pod: CPU sát limit, latency tăng vọt nhiều lần](anh/hpa-2-pod.png)

## Diễn biến

| Thời điểm | Số pod | CPU trung bình so với requests |
| --- | --- | --- |
| bắt đầu | 2 | 1% |
| sau 1 phút | 2 | 62%, vượt mục tiêu 60% |
| sau 1 phút rưỡi | 3 | 93% |
| sau 2 phút rưỡi | 5 | 80%, rồi giảm về khoảng 50% |
| hết tải khoảng 4 phút | 3 | 1% |
| hết tải khoảng 5 phút | 2 | 1% |

- **Thêm pod nhanh, bớt pod chậm** là có chủ ý. Thừa pod vài phút thì không sao, còn bớt sớm mà tải quay lại thì khách phải chờ.
- **HPA luôn đi sau tải.** Từ lúc vượt ngưỡng tới lúc đủ pod mất khoảng một phút, và khách chịu chậm trong lúc đó. Vì vậy mục tiêu là 60% chứ không phải 90%: phải chừa chỗ cho khoảng thời gian này.

## Cách tính số pod

```text
số pod cần = làm tròn lên (số pod hiện có × CPU đang dùng ÷ mục tiêu)
           = 3 × 85% ÷ 60% = 4,25 → 5
```

Phần trăm tính theo **requests**, không theo limits. Không đặt requests thì HPA không tính được.

## Cần nhớ

- **Kết nối database:** mỗi pod mở tối đa 11 kết nối. 6 pod, cộng 2 pod dư lúc đang cập nhật, là 88, còn dưới mức 100 của PostgreSQL. Tăng số pod mà quên chỗ này thì database từ chối kết nối.
- **Argo CD:** đã bỏ `replicas` khỏi Deployment. Thử bằng một ứng dụng Argo CD tạm có bật `selfHeal`: 5 pod đang chạy mà vẫn `Synced`, không bị kéo về 2.
- **Lúc mới bật HPA:** bỏ `replicas` thì Kubernetes hiểu là 1, nên số pod tụt xuống 1 trong vài giây rồi HPA đưa về 2. Chỉ xảy ra một lần.
- **Không phải lúc nào thêm pod cũng giúp.** Trong [ba sự cố](su-co.md), chỉ sự cố hết CPU là thêm pod có ích.
