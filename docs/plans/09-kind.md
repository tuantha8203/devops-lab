# Plan 09 · Tạo cluster bằng kind

**Phần 4. Kubernetes**

**Mục tiêu:** Có một cluster 1 control plane và 2 worker trên máy. Đây là môi trường prod.

## Làm gì

- [x] Khai báo 1 control plane và 2 worker trong file, ghim phiên bản Kubernetes
- [x] Khai báo `extraPortMappings`: cổng 80 của máy (chỉ ở `127.0.0.1`) vào cổng 30080 của node. Plan 12 cần chỗ này, mà kind chỉ nhận lúc tạo cluster
- [x] Tạo namespace `shop-prod`

Nếu sau này pod lỗi và log có dòng `too many open files` thì nâng giới hạn inotify của máy: `sudo sysctl fs.inotify.max_user_instances=512`. Chưa gặp thì không cần làm.

## File tạo hoặc sửa

`infra/kind/cluster.yaml`, `infra/k8s/namespace.yaml`

## Xong khi

- [x] `kubectl get nodes` thấy 3 node đều `Ready`
- [x] `docker ps` thấy cổng 80 của máy đã nối vào node
- [x] Xóa cluster rồi tạo lại bằng file vẫn ra y như cũ

**Commit:** `infra: tạo cluster kind 3 node`

---

← [Plan 08](08-ci-image.md) · [Mục lục](README.md) · [Plan 10](10-k8s-app.md) →
