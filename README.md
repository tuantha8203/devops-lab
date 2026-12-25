# devops-lab

Dự án học DevOps: đưa một app nhỏ từ máy cá nhân lên Kubernetes, có CI, GitOps, Vault và observability. App cố tình đơn giản, vì phần cần học là DevOps.

```text
khách → orders → payments (giả lập đối tác, chỉnh được độ chậm và tỉ lệ lỗi)
           └──→ PostgreSQL
```

## Các service

| Service | Nhiệm vụ | Trạng thái |
| --- | --- | --- |
| [`orders`](services/orders) | Nhận đơn hàng, lưu PostgreSQL, gọi `payments` để thanh toán | chạy được |
| [`payments`](services/payments) | Giả lập việc gọi đối tác thanh toán | chạy được |

Mỗi service là một project Node.js + TypeScript riêng, có `package.json` và lockfile riêng.

## Chạy thử

Cần Node.js 24 trở lên và Docker. Chạy PostgreSQL:

```bash
docker run -d --name shop-db -p 127.0.0.1:5432:5432 \
  -e POSTGRES_USER=app -e POSTGRES_PASSWORD=app -e POSTGRES_DB=app \
  postgres:17-alpine
```

Terminal 1, chạy `payments`:

```bash
cd services/payments
npm ci && npm run build
npm start
```

Terminal 2, chạy `orders`:

```bash
cd services/orders
npm ci && npm run build
export DATABASE_URL=postgres://app:app@localhost:5432/app
export RECEIPT_SECRET=local-only
npm run migrate
npm start
```

Terminal 3, tạo một đơn rồi xem lại:

```bash
curl -X POST http://localhost:8080/orders \
  -H 'content-type: application/json' \
  -d '{"customer_id":"cus_1","amount":150000}'

curl 'http://localhost:8080/orders?customer_id=cus_1'
```

Xong thì xóa database: `docker rm -f -v shop-db`.

Các lệnh khác trong từng service: `npm run dev` (tự chạy lại khi sửa code), `npm run typecheck`. Riêng `orders` có `npm run seed -- 1000000` để tạo đơn mẫu.

## Kiểm tra code

Chạy trong từng service:

```bash
npm run lint
npm run typecheck
npm test
```

Test của `orders` cần PostgreSQL thật. Mỗi lần chạy, nó tạo một database riêng rồi xóa đi, nên dùng chung được với database `shop-db` ở trên mà không đụng tới dữ liệu:

```bash
export TEST_DATABASE_URL=postgres://app:app@localhost:5432/app
npm test
```

## Build image

```bash
docker build -t devops-lab-payments services/payments
docker build -t devops-lab-orders services/orders

docker run --rm -p 127.0.0.1:8081:8081 devops-lab-payments
```

Migration chạy bằng chính image của `orders`, với lệnh `node dist/migrate.js`.

## Biến môi trường

Service chỉ đọc biến môi trường được truyền vào, không tự đọc file `.env`. Cả hai service đều có `LOG_LEVEL`, mặc định `info`; đặt `debug` để thấy cả log của health check.

**`orders`**

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `DATABASE_URL` | bắt buộc | địa chỉ PostgreSQL |
| `RECEIPT_SECRET` | bắt buộc | khóa dùng để ký biên lai |
| `PORT` | `8080` | cổng nghe |
| `DB_POOL_MAX` | `10` | số kết nối tối đa tới database, chưa tính 1 kết nối riêng cho health check |
| `PAYMENTS_URL` | `http://localhost:8081` | địa chỉ của `payments` |
| `PAYMENTS_TIMEOUT_MS` | `10000` | chờ `payments` tối đa bao lâu |

**`payments`**

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT` | `8081` | cổng nghe |
| `PARTNER_DELAY_MS` | `0` | đối tác chậm bao nhiêu mili giây |
| `PARTNER_ERROR_RATE` | `0` | tỉ lệ đối tác báo lỗi, từ `0` tới `1` |

## Kế hoạch

Dự án làm theo 25 plan nhỏ, xem [docs/plans](docs/plans/README.md).
