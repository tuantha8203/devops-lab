# Plan 14 · Cài Argo CD

**Phần 6. CD với GitOps**

**Mục tiêu:** Git là chuẩn: sửa file trong Git thì prod tự đổi theo.

## Làm gì

- [ ] Tạo repo cấu hình `devops-lab-gitops`, chuyển sang đó: chart, values, và `infra/` (trừ `infra/kind/`)
- [ ] Cài Argo CD vào cluster
- [ ] Khai báo ứng dụng: một cho `infra/`, một cho `orders`, một cho `payments`
- [ ] Bật auto-sync, `selfHeal` và `prune`
- [ ] Secret mật khẩu vẫn tạo tay tới plan 16

## File tạo hoặc sửa

repo mới `devops-lab-gitops`: `apps/`, `charts/`, `values/`, `infra/`

## Xong khi

- [ ] Sửa số pod trong Git, cluster đổi theo mà không cần gõ `kubectl`
- [ ] Sửa tay bằng `kubectl scale`, Argo CD tự đưa về đúng như Git

**Commit:** `feat: deploy prod bằng Argo CD`

---

← [Plan 13](13-helm.md) · [Mục lục](README.md) · [Plan 15](15-release.md) →
