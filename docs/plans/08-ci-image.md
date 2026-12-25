# Plan 08 · CI: build image và đẩy lên GHCR

**Phần 3. CI với GitHub Actions**

**Mục tiêu:** Merge vào `main` là có image mới, gắn với đúng commit đó.

## Làm gì

- [x] Test pass thì build image của từng service rồi đẩy lên GHCR
- [x] Đặt tag theo commit SHA, không dùng `latest`
- [x] Chỉ job đẩy image có quyền `packages: write`
- [x] Sau lần đẩy đầu tiên, vào trang Packages chuyển hai package sang **public**. GHCR mặc định để private dù repo public, và cluster sẽ không kéo được image

## File tạo hoặc sửa

`.github/workflows/ci.yml`

## Xong khi

- [x] Merge một pull request, trang Packages có hai image mới đúng tag
- [x] `docker logout ghcr.io` rồi `docker pull` image đó vẫn được
- [x] Pull request chưa merge thì không đẩy image nào

**Commit:** `ci: build và đẩy image lên GHCR`

---

← [Plan 07](07-ci-test.md) · [Mục lục](README.md) · [Plan 09](09-kind.md) →
