# Plan 24 · Tăng tải và HPA

**Phần 9. Hiệu năng: giả lập, đo, tìm, sửa**

**Mục tiêu:** Tải tăng thì tự thêm pod, tải giảm thì tự bớt, và nhìn thấy việc đó trên dashboard.

## Làm gì

- [x] Cài metrics-server (trên kind thường phải thêm cờ `--kubelet-insecure-tls`)
- [x] Thêm HPA cho `orders`: từ 2 tới 6 pod, mục tiêu 60% CPU. HPA tính theo **requests**, không theo limits
- [x] Khi bật HPA thì bỏ `replicas` khỏi Deployment, để Argo CD không ghi đè số pod
- [x] Kiểm tra trước: 6 pod × số kết nối tối đa của mỗi pool phải nhỏ hơn `max_connections` của PostgreSQL
- [x] Viết kịch bản tăng tải dần, giữ một lúc, rồi giảm
- [x] Thêm biểu đồ số pod vào dashboard

## File tạo hoặc sửa

template HPA trong chart ở repo `devops-lab-gitops`, `loadtest/ramp.js`, `docs/ghi-chu/hpa.md`

## Xong khi

- [x] Tải tăng: số pod tăng, latency tăng rồi giảm lại khi pod mới sẵn sàng
- [x] Hết tải: số pod giảm về 2 sau vài phút
- [x] Argo CD vẫn báo `Synced` trong lúc số pod thay đổi
- [x] Đặt HPA tối đa 2 pod rồi chạy lại, so được hai biểu đồ latency

**Commit:** `feat(chart): thêm HPA cho orders`

---

← [Plan 23](23-cpu.md) · [Mục lục](README.md)
