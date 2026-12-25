# Plan 04 · Test tự động

**Phần 1. App mẫu**

**Mục tiêu:** Có vài test đủ tin cậy để CI dựa vào đó mà cho phép merge.

## Làm gì

- [x] Unit test cho kiểm tra dữ liệu đầu vào
- [x] Integration test cho `orders` với PostgreSQL thật, `payments` thì giả lập
- [x] Thêm lint (ESLint + `typescript-eslint`) và kiểm tra kiểu

## File tạo hoặc sửa

`services/*/test/`, `services/*/package.json`, `services/*/eslint.config.js`

## Xong khi

- [x] Chạy test 5 lần liên tiếp đều pass
- [x] Cố tình sửa sai một chỗ trong code thì có test fail

**Commit:** `test: thêm unit test và integration test`

---

← [Plan 03](03-orders.md) · [Mục lục](README.md) · [Plan 05](05-dockerfile.md) →
