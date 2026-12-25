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

## Chạy trên máy

Chỉ cần Docker:

```bash
cp .env.example .env
docker compose up -d --build --wait
```

Lệnh này chạy PostgreSQL, migration, `payments` và `orders` theo đúng thứ tự. Tạo một đơn rồi xem lại:

```bash
curl -X POST http://localhost:8080/orders \
  -H 'content-type: application/json' \
  -d '{"customer_id":"cus_1","amount":150000}'

curl 'http://localhost:8080/orders?customer_id=cus_1'
```

| Muốn | Lệnh |
| --- | --- |
| Xem trạng thái | `docker compose ps -a` |
| Xem log | `docker compose logs -f orders payments` |
| Giả lập đối tác chậm hoặc lỗi | sửa `PARTNER_DELAY_MS`, `PARTNER_ERROR_RATE` trong `.env`, rồi `docker compose up -d --wait` |
| Tạo 1 triệu đơn mẫu | `docker compose run --rm orders node dist/seed.js 1000000` |
| Dừng, giữ dữ liệu | `docker compose down` |
| Dừng, xóa cả dữ liệu | `docker compose down -v` |

### Chạy một service ngoài Docker

Tiện khi đang sửa code, cần Node.js 24 trở lên. Ví dụ với `orders`, dừng bản trong Docker để nhường cổng:

```bash
docker compose stop orders
cd services/orders
npm ci
export DATABASE_URL=postgres://app:app@localhost:5432/app RECEIPT_SECRET=local-only
npm run dev
```

## Kiểm tra code

Chạy trong từng service:

```bash
npm run lint
npm run typecheck
npm test
```

Test của `orders` cần PostgreSQL thật. Mỗi lần chạy, nó tạo một database riêng rồi xóa đi, nên dùng chung được với database của Compose mà không đụng tới dữ liệu:

```bash
export TEST_DATABASE_URL=postgres://app:app@localhost:5432/app
npm test
```

Khi mở pull request, GitHub Actions tự chạy đúng ba lệnh trên cho từng service ([ci.yml](.github/workflows/ci.yml)). Nhánh `main` được bảo vệ: phải qua pull request, và hai check `payments`, `orders` phải pass thì mới merge được.

## Image

Code vào `main` và test pass thì CI build image rồi đẩy lên GitHub Container Registry. Tag là commit SHA đầy đủ, không có `latest`:

```text
ghcr.io/tuantha8203/devops-lab-payments:<commit SHA>
ghcr.io/tuantha8203/devops-lab-orders:<commit SHA>
```

Migration chạy bằng chính image `orders`, với lệnh `node dist/migrate.js`.

## Cluster (prod)

Prod là một cluster Kubernetes chạy trên máy bằng [kind](https://kind.sigs.k8s.io/): 1 control plane và 2 worker, mỗi node là một container Docker. Cần cài `kind`, `kubectl` và `helm`, và cổng 80 của máy phải đang trống.

```bash
kind create cluster --config infra/kind/cluster.yaml --wait 3m
kubectl apply -f infra/k8s/namespace.yaml
kubectl get nodes
```

| Muốn | Lệnh |
| --- | --- |
| Tạm dừng cho nhẹ máy, giữ nguyên mọi thứ | `docker stop $(kind get nodes --name devops-lab)` |
| Chạy lại | `docker start $(kind get nodes --name devops-lab)` |
| Xóa hẳn, mất cả dữ liệu | `kind delete cluster --name devops-lab` |

### Deploy app lên cluster

Tạo mật khẩu ngẫu nhiên, chỉ làm một lần cho mỗi cluster. Mật khẩu nằm trong cluster, không ghi vào Git:

```bash
kubectl -n shop-prod create secret generic shop-secrets \
  --from-literal=POSTGRES_PASSWORD="$(openssl rand -hex 16)" \
  --from-literal=RECEIPT_SECRET="$(openssl rand -hex 32)"
```

Chạy database:

```bash
kubectl apply -f infra/k8s/postgres.yaml
kubectl -n shop-prod rollout status statefulset/db
```

Cài cửa vào, [Envoy Gateway](https://gateway.envoyproxy.io/), một lần cho mỗi cluster:

```bash
helm install envoy-gateway oci://docker.io/envoyproxy/gateway-helm --version v1.10.1 \
  -n envoy-gateway-system --create-namespace --wait
kubectl apply -f infra/gateway/
kubectl -n shop-prod wait --for=condition=Programmed gateway/shop --timeout=180s
```

Cài hai service. Cả hai dùng chung chart `charts/shop-service`, phần riêng nằm trong `charts/values/`:

```bash
helm upgrade --install payments charts/shop-service -n shop-prod \
  -f charts/values/payments.yaml --rollback-on-failure
helm upgrade --install orders charts/shop-service -n shop-prod \
  -f charts/values/orders.yaml --rollback-on-failure
```

Gọi thử:

```bash
curl -H 'content-type: application/json' \
  -d '{"customer_id":"cus_1","amount":150000}' http://shop.localhost/orders
```

Chỉ `/orders` của `shop.localhost` được mở. `payments` và `/health/*` không có route nên bên ngoài nhận 404.

### Đổi phiên bản và quay lại bản cũ

Sửa `image.tag` hoặc cấu hình trong `charts/values/` rồi chạy lại đúng lệnh `helm upgrade` ở trên. Với `orders`, migration chạy trước. Migration lỗi hoặc pod mới không sẵn sàng thì Helm tự quay về bản cũ.

```bash
helm history orders -n shop-prod
helm rollback orders <số revision> -n shop-prod --wait
```

`helm rollback` chỉ đưa app và cấu hình về bản cũ, **không** hoàn tác migration đã chạy trong database.

### Khi pod không chạy

Xem theo thứ tự trạng thái → Events → log:

```bash
kubectl -n shop-prod get pods
kubectl -n shop-prod describe pod <tên pod>
kubectl -n shop-prod logs <tên pod>
```

| Trạng thái | Nghĩa là | Xem ở đâu |
| --- | --- | --- |
| `ImagePullBackOff`, `ErrImagePull` | không tải được image, thường do sai tên hoặc sai tag | Events |
| `CrashLoopBackOff`, `Error` | app chạy lên rồi tự tắt, Kubernetes cứ khởi động lại | log của app |

Sửa xong thì chạy lại `helm upgrade`. Migration lỗi thì xem `kubectl -n shop-prod logs job/orders-migrate`.

## Biến môi trường

Compose đọc `.env` rồi truyền giá trị vào từng container. Bản thân service không tự đọc file `.env`. Cả hai service đều có `LOG_LEVEL`, mặc định `info`; đặt `debug` để thấy cả log của health check.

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
