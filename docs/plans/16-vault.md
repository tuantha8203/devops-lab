# Plan 16 · Vault: cất secret và đưa vào app

**Phần 7. Vault**

**Mục tiêu:** App lấy mật khẩu từ Vault, trong Git chỉ còn tên của secret.

## Làm gì

- [x] Cài Vault qua Argo CD, lưu dữ liệu xuống đĩa, không dùng chế độ dev vì khởi động lại là mất hết
- [x] Khởi tạo, mở khóa (unseal), cất khóa ở ngoài Git
- [x] Lưu mật khẩu database vào Vault
- [x] Cài Vault Secrets Operator để đồng bộ secret từ Vault vào Kubernetes. Operator đăng nhập bằng ServiceAccount, policy chỉ cho đọc secret của app
- [x] Đặt khai báo đồng bộ trong `infra/`, không đặt trong chart: Job migration chạy trước phần còn lại của chart, nên secret nằm trong chart sẽ tới quá muộn
- [x] Xóa Secret đã tạo tay ở plan 10

## File tạo hoặc sửa

`infra/vault/` ở repo `devops-lab-gitops`

## Xong khi

- [x] App chạy được với mật khẩu lấy từ Vault
- [x] Khởi động lại pod Vault, mở khóa xong thì secret vẫn còn
- [x] Tìm trong cả hai repo không có mật khẩu

**Commit:** `feat: lấy secret từ Vault`

---

← [Plan 15](15-release.md) · [Mục lục](README.md) · [Plan 17](17-metrics.md) →
