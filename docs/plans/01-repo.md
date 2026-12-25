# Plan 01 · Tạo repo và khung thư mục

**Phần 1. App mẫu**

**Mục tiêu:** Có repo `devops-lab` trên GitHub với khung thư mục rõ ràng, để mọi plan sau chỉ việc thêm vào.

## Làm gì

- [ ] Tạo repo `devops-lab` ở chế độ public, để GitHub Actions và GHCR miễn phí
- [ ] Tạo hai thư mục service, mỗi thư mục là một project Node.js 24 + TypeScript 6.0 riêng
- [ ] Thêm `.gitignore` có `node_modules`, `dist`, `.env`
- [ ] Viết README ngắn: dự án là gì, có những service nào

## File tạo hoặc sửa

`services/orders/`, `services/payments/`, `.gitignore`, `.editorconfig`, `README.md`

## Xong khi

- [ ] Clone lại repo ở thư mục khác, `npm ci` trong từng service chạy được
- [ ] Tạo thử file `.env`, `git status` không thấy file đó

**Commit:** `chore: khởi tạo repo devops-lab`

---

[Mục lục](README.md) · [Plan 02](02-payments.md) →
