# Plan 10 · Deploy app và PostgreSQL

**Phần 4. Kubernetes**

**Mục tiêu:** Cả hệ thống chạy trên Kubernetes bằng manifest tự viết tay.

## Làm gì

- [ ] PostgreSQL: StatefulSet có volume riêng, và Service
- [ ] `orders`, `payments`: Deployment 2 pod, Service và ConfigMap. Dùng image từ GHCR, ghi rõ tag
- [ ] Tạo Secret mật khẩu bằng lệnh `kubectl`, **không** commit. Plan 16 sẽ thay bằng Vault
- [ ] Chạy migration bằng một Job trước khi chạy `orders`
- [ ] Tập debug theo thứ tự trạng thái → Events → log: ghi sai tên image (`ImagePullBackOff`), rồi cho app lỗi lúc khởi động (`CrashLoopBackOff`)

## File tạo hoặc sửa

`infra/k8s/postgres.yaml`, `infra/k8s/orders.yaml`, `infra/k8s/payments.yaml`, `infra/k8s/migrate-job.yaml`

## Xong khi

- [ ] `kubectl port-forward` vào `orders` rồi tạo được đơn
- [ ] `kubectl get pods -o wide`: pod nằm trên cả hai worker
- [ ] Xóa pod `orders`, Kubernetes tự tạo pod mới. Xóa pod database, đơn cũ vẫn còn

**Commit:** `infra: deploy app và PostgreSQL lên Kubernetes`

---

← [Plan 09](09-kind.md) · [Mục lục](README.md) · [Plan 11](11-health-check.md) →
