# Plan 13 · Gom manifest thành Helm chart

**Phần 5. Helm**

**Mục tiêu:** Một chart dùng cho cả hai service, không phải chép manifest.

## Làm gì

- [ ] Chuyển Deployment, Service, ConfigMap, HTTPRoute thành template. Chart được cài hai lần: một release cho `orders`, một cho `payments`
- [ ] Chỗ khác nhau giữa hai service đưa vào values, mỗi service một file
- [ ] Đổi ConfigMap thì pod tự khởi động lại: thêm checksum của ConfigMap vào annotation của pod
- [ ] Job migration thành Helm hook `pre-install,pre-upgrade`, chỉ bật cho `orders`. Job không dùng ConfigMap của chart, vì hook chạy trước khi ConfigMap được tạo
- [ ] PostgreSQL và Gateway không đưa vào chart, vẫn nằm trong `infra/`
- [ ] Thử `helm history` và `helm rollback`

## File tạo hoặc sửa

`charts/shop-service/`, `charts/values/orders.yaml`, `charts/values/payments.yaml`

## Xong khi

- [ ] `helm template` ra manifest giống bản viết tay
- [ ] Xóa bản viết tay của hai service, cài lại bằng Helm, app chạy như cũ
- [ ] Migration lỗi thì bản mới không được deploy, bản cũ vẫn chạy

**Commit:** `feat(chart): thêm chart shop-service`

---

← [Plan 12](12-gateway.md) · [Mục lục](README.md) · [Plan 14](14-argocd.md) →
