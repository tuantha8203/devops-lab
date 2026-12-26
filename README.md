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
kubectl get nodes
```

| Muốn | Lệnh |
| --- | --- |
| Tạm dừng cho nhẹ máy, giữ nguyên mọi thứ | `docker stop $(kind get nodes --name devops-lab)` |
| Chạy lại | `docker start $(kind get nodes --name devops-lab)` |
| Xóa hẳn, mất cả dữ liệu | `kind delete cluster --name devops-lab` |

Chạy lại cluster xong thì mở khóa Vault bằng `scripts/vault-unseal.sh` ở repo `devops-lab-gitops`.

### Deploy

Prod chạy cái gì thì ghi ở repo [devops-lab-gitops](https://github.com/tuantha8203/devops-lab-gitops): Helm chart, phiên bản của từng service, database, Gateway. Argo CD trong cluster theo dõi repo đó và tự đồng bộ. Cách dựng từ đầu cũng nằm trong README ở đó.

App mở ở http://shop.localhost, chỉ có `/orders`. `payments` và `/health/*` không có route nên bên ngoài nhận 404.

### Đưa bản mới lên prod

```text
merge code → CI test → build image → đẩy lên GHCR → CI mở pull request ở devops-lab-gitops
           → bạn merge → Argo CD thấy Git đổi → rolling update vào prod
```

CI chỉ đưa lên service có code thay đổi so với bản prod đang chạy, nên sửa tài liệu thì không có pull request nào. Nếu pull request cũ chưa merge, nó được cập nhật thành bản mới nhất.

Quay về bản cũ: vào pull request đã merge ở `devops-lab-gitops`, bấm **Revert** rồi merge.

CI cần secret `GITOPS_TOKEN`: một fine-grained token chỉ có quyền ghi **Contents** và **Pull requests** của `devops-lab-gitops`. CI không có quyền truy cập cluster.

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

Sửa thì sửa trong `devops-lab-gitops`, Argo CD tự đưa lên cluster. Migration lỗi thì xem `kubectl -n shop-prod logs job/orders-migrate`.

## Biến môi trường

Compose đọc `.env` rồi truyền giá trị vào từng container. Bản thân service không tự đọc file `.env`. Cả hai service đều có `LOG_LEVEL`, mặc định `info`; đặt `debug` để thấy cả log của health check.

Có `OTEL_EXPORTER_OTLP_ENDPOINT` thì service gửi số liệu và trace về OpenTelemetry Collector ở địa chỉ đó, không có thì tắt hẳn. Trên máy không cần, prod thì Helm chart tự đặt cùng các biến `OTEL_*` khác.

**`orders`**

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `DATABASE_URL` | bắt buộc | địa chỉ PostgreSQL |
| `RECEIPT_SECRET` | bắt buộc | khóa dùng để ký biên lai |
| `PORT` | `8080` | cổng nghe |
| `DB_POOL_MAX` | `10` | số kết nối tối đa tới database, chưa tính 1 kết nối riêng cho health check |
| `PAYMENTS_URL` | `http://localhost:8081` | địa chỉ của `payments` |
| `PAYMENTS_TIMEOUT_MS` | `1000` | chờ `payments` tối đa bao lâu. Hết giờ thì trả `202`, đơn ở trạng thái `pending` |

**`payments`**

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT` | `8081` | cổng nghe |
| `PARTNER_DELAY_MS` | `0` | đối tác chậm bao nhiêu mili giây |
| `PARTNER_ERROR_RATE` | `0` | tỉ lệ đối tác báo lỗi, từ `0` tới `1` |

## Đo hiệu năng

[`loadtest/orders.js`](loadtest/orders.js) gửi đều 5 request tạo đơn mỗi giây trong 1 phút vào prod, rồi in p50, p95, p99. Chạy bằng Docker, không cần cài k6:

```bash
docker run --rm --network host --add-host shop.localhost:127.0.0.1 \
  -v "$PWD/loadtest:/loadtest:ro" grafana/k6:2.4.0 run /loadtest/orders.js
```

[`loadtest/list-orders.js`](loadtest/list-orders.js) thì đo việc xem danh sách đơn, cần tạo dữ liệu mẫu trước. [`loadtest/receipt.js`](loadtest/receipt.js) đo việc tạo biên lai. [`loadtest/ramp.js`](loadtest/ramp.js) tăng tải dần để xem HPA thêm bớt pod, kết quả ở [docs/ghi-chu/hpa.md](docs/ghi-chu/hpa.md).

Muốn đo bản local thì thêm `-e BASE_URL=http://localhost:8080` ngay sau `run`. Kết quả các lần giả lập sự cố nằm ở [docs/ghi-chu/su-co.md](docs/ghi-chu/su-co.md).

## Kế hoạch

Dự án làm theo 24 plan nhỏ, xem [docs/plans](docs/plans/README.md).
