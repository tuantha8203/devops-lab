# Plan 12 · Mở app ra ngoài bằng Gateway API

**Phần 4. Kubernetes**

**Mục tiêu:** Truy cập app qua một cửa vào duy nhất, không cần `port-forward`.

## Làm gì

- [ ] Cài một controller hỗ trợ Gateway API, ví dụ Envoy Gateway. Không dùng Ingress NGINX vì đã ngừng bảo trì
- [ ] Cho Service của Gateway dùng NodePort 30080, khớp với cổng đã mở ở plan 09
- [ ] Tạo Gateway, và HTTPRoute trỏ `shop.localhost` tới `orders`
- [ ] `payments` chỉ gọi được từ trong cluster, không có route

## File tạo hoặc sửa

`infra/gateway/`

## Xong khi

- [ ] Tạo được đơn qua `http://shop.localhost`
- [ ] Không có đường nào gọi được `payments` từ ngoài cluster

**Commit:** `infra: mở app qua Gateway API`

---

← [Plan 11](11-health-check.md) · [Mục lục](README.md) · [Plan 13](13-helm.md) →
