# devops-lab

Dự án học DevOps: đưa một app nhỏ từ máy cá nhân lên Kubernetes, có CI, GitOps, Vault và observability. App cố tình đơn giản, vì phần cần học là DevOps.

```text
khách → orders → payments (giả lập đối tác, chỉnh được độ chậm và tỉ lệ lỗi)
           └──→ PostgreSQL
```

## Các service

| Service | Nhiệm vụ | Trạng thái |
| --- | --- | --- |
| [`orders`](services/orders) | Nhận đơn hàng, lưu PostgreSQL, gọi `payments` để thanh toán | mới có khung |
| [`payments`](services/payments) | Giả lập việc gọi đối tác thanh toán | chạy được |

Mỗi service là một project Node.js + TypeScript riêng, có `package.json` và lockfile riêng.

## Chạy thử

Cần Node.js 24 trở lên.

```bash
cd services/orders   # hoặc services/payments
npm ci
npm run build
npm start
```

Các lệnh khác: `npm run dev` (tự chạy lại khi sửa code), `npm run typecheck`.

### Biến môi trường của `payments`

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT` | `8081` | cổng nghe |
| `LOG_LEVEL` | `info` | đặt `debug` để thấy cả log của health check |
| `PARTNER_DELAY_MS` | `0` | đối tác chậm bao nhiêu mili giây |
| `PARTNER_ERROR_RATE` | `0` | tỉ lệ đối tác báo lỗi, từ `0` tới `1` |

```bash
curl -X POST http://localhost:8081/charges \
  -H 'content-type: application/json' \
  -d '{"order_id":"ord_1","amount":150000}'
```

## Kế hoạch

Dự án làm theo 25 plan nhỏ, xem [docs/plans](docs/plans/README.md).
