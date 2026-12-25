# Plan 15 · Đưa bản mới lên prod và rollback

**Phần 6. CD với GitOps**

**Mục tiêu:** Lên prod là merge một pull request, quay về bản cũ là `git revert`.

## Làm gì

- [ ] Sau khi đẩy image, CI của `devops-lab` mở pull request ghi tag mới vào `values/` của `devops-lab-gitops`
- [ ] Dùng token chỉ ghi được vào đúng repo đó. CI không giữ quyền truy cập cluster
- [ ] Merge pull request thì Argo CD tự đồng bộ
- [ ] Tập rollback: đưa một bản lỗi lên, `git revert`, xem prod quay về bản cũ

## Toàn bộ luồng

```text
merge code → CI test → build image → đẩy lên GHCR → CI mở pull request ở repo cấu hình
           → bạn merge → Argo CD thấy Git đổi → rolling update vào prod
```

## File tạo hoặc sửa

`.github/workflows/ci.yml` ở repo `devops-lab`

## Xong khi

- [ ] Sửa một dòng code, merge hai pull request, thấy thay đổi ở `http://shop.localhost`
- [ ] Nhìn commit trong repo cấu hình biết prod đang chạy bản nào
- [ ] Bản lỗi không qua được readiness thì pod cũ vẫn phục vụ; `git revert` xong thì Argo CD báo `Synced` và `Healthy`

**Commit:** `ci: tự mở pull request đưa bản mới lên prod`

---

← [Plan 14](14-argocd.md) · [Mục lục](README.md) · [Plan 16](16-vault.md) →
