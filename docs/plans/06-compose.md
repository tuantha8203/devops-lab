# Plan 06 · Docker Compose

**Phần 2. Local: Docker và Docker Compose**

**Mục tiêu:** Một lệnh chạy đủ `orders`, `payments` và PostgreSQL. Đây là môi trường local.

## Làm gì

- [x] Khai báo 3 service, thêm một service `migrate` chạy xong rồi thoát
- [x] Health check cho từng service, `depends_on` chờ đúng điều kiện (`service_healthy`, `service_completed_successfully`)
- [x] `ports` chỉ mở ở `127.0.0.1`, dữ liệu database nằm trong volume
- [x] Mật khẩu local để giá trị mẫu trong `.env.example`

## File tạo hoặc sửa

`compose.yaml`, `.env.example`

## Xong khi

- [x] Clone repo mới, chép `.env.example` thành `.env`, chạy `docker compose up -d --wait` là tạo được đơn
- [x] `docker compose down` rồi `up` lại: đơn cũ vẫn còn
- [x] Tắt database: `docker compose ps` báo `orders` là `unhealthy`, nhưng Docker **không** tự khởi động lại nó. Plan 11 sẽ so chỗ này với Kubernetes

**Commit:** `build: thêm Docker Compose cho môi trường local`

---

← [Plan 05](05-dockerfile.md) · [Mục lục](README.md) · [Plan 07](07-ci-test.md) →
