# Plan 07 · CI: lint và test

**Phần 3. CI với GitHub Actions**

**Mục tiêu:** Pull request nào cũng được kiểm tra tự động trước khi merge.

## Làm gì

- [x] Chạy khi mở pull request và khi push vào `main`
- [x] Chạy lint, kiểm tra kiểu và test cho từng service, có PostgreSQL cho integration test
- [x] `permissions` mặc định chỉ có `contents: read`, action ghim theo commit SHA
- [x] Bật luật bảo vệ nhánh `main`: phải qua pull request và CI phải pass. Số người duyệt để 0, vì bạn không tự duyệt được pull request của mình

## File tạo hoặc sửa

`.github/workflows/ci.yml`

## Xong khi

- [x] Mở pull request có test fail thì không merge được
- [x] Sửa lại cho đúng thì merge được

**Commit:** `ci: chạy lint và test cho mỗi pull request`

---

← [Plan 06](06-compose.md) · [Mục lục](README.md) · [Plan 08](08-ci-image.md) →
