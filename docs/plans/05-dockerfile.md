# Plan 05 · Dockerfile

**Phần 2. Local: Docker và Docker Compose**

**Mục tiêu:** Mỗi service build ra một image nhỏ, không chạy bằng root.

## Làm gì

- [x] Viết multi-stage build, chép file khai báo thư viện trước, source code sau
- [x] Chọn base image nhỏ, stage cuối chỉ có thứ cần để chạy
- [x] Dùng `USER` với UID dạng số, `CMD` dạng exec form
- [x] Thêm `.dockerignore` để `.env` không lọt vào image

## File tạo hoặc sửa

`services/*/Dockerfile`, `services/*/.dockerignore`

## Xong khi

- [x] `docker exec <container> id` ra user thường, không phải `root`
- [x] `docker stop` xong dưới 2 giây, exit code 0
- [x] Sửa một dòng code rồi build lại: bước cài thư viện được lấy từ cache

**Commit:** `build: thêm Dockerfile cho orders và payments`

---

← [Plan 04](04-test.md) · [Mục lục](README.md) · [Plan 06](06-compose.md) →
