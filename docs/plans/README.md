# DevOps Lab – Mục lục plan

Dự án học luồng DevOps chính, từ lúc viết code tới lúc chạy trên prod, rồi giả lập sự cố và tìm ra nguyên nhân. Có 25 plan, làm lần lượt từ trên xuống. Mỗi plan kết thúc bằng một commit và một cách kiểm tra được.

## App

```text
khách → Gateway → orders → payments (giả lập đối tác, chỉnh được độ chậm và tỉ lệ lỗi)
                     └──→ PostgreSQL
```

App viết bằng Node.js + TypeScript và cố tình nhỏ, vì phần cần học là DevOps.

## Hai môi trường

| | Local | Prod |
| --- | --- | --- |
| Chạy bằng | Docker Compose | Kubernetes (kind): 1 control plane, 2 worker |
| Có bản mới khi | bạn tự chạy lại | merge pull request ở repo cấu hình |
| Secret | giá trị mẫu trong `.env` | Vault |

"Prod" ở đây là cluster chạy trên máy bạn, dùng để tập.

## Hai repo

| Repo | Chứa gì |
| --- | --- |
| `devops-lab` | source code, Dockerfile, Compose, CI, file tạo cluster, script tạo tải |
| `devops-lab-gitops` (có từ plan 14) | Helm chart, values, khai báo Argo CD, `infra/`: database, Gateway, Vault, monitoring |

## Toàn bộ luồng khi làm xong

```text
merge code → GitHub Actions: test, build → image lên GHCR → pull request ở repo cấu hình
           → bạn merge → Argo CD đồng bộ vào prod
           → app lấy secret từ Vault, gửi metrics, log, trace về Grafana
           → có sự cố thì alert báo, nhìn dashboard và trace để tìm nguyên nhân
```

## Danh sách plan

Làm xong plan nào thì đổi ☐ thành ✅.

### Phần 1. App mẫu

| Xong | Plan | Kết quả |
| --- | --- | --- |
| ✅ | [01. Tạo repo và khung thư mục](01-repo.md) | Có repo `devops-lab` trên GitHub với khung thư mục rõ ràng, để mọi plan sau chỉ việc thêm vào. |
| ✅ | [02. Service payments](02-payments.md) | Có service nhỏ giả lập việc gọi đối tác thanh toán, chỉnh được độ chậm và tỉ lệ lỗi để dùng khi giả lập sự cố. |
| ✅ | [03. Service orders](03-orders.md) | Có service chính: nhận đơn hàng, lưu PostgreSQL và gọi sang `payments`. Ba chỗ chậm của phần 9 được cài sẵn ở đây. |
| ✅ | [04. Test tự động](04-test.md) | Có vài test đủ tin cậy để CI dựa vào đó mà cho phép merge. |

### Phần 2. Local: Docker và Docker Compose

| Xong | Plan | Kết quả |
| --- | --- | --- |
| ✅ | [05. Dockerfile](05-dockerfile.md) | Mỗi service build ra một image nhỏ, không chạy bằng root. |
| ✅ | [06. Docker Compose](06-compose.md) | Một lệnh chạy đủ `orders`, `payments` và PostgreSQL. Đây là môi trường local. |

### Phần 3. CI với GitHub Actions

| Xong | Plan | Kết quả |
| --- | --- | --- |
| ☐ | [07. CI: lint và test](07-ci-test.md) | Pull request nào cũng được kiểm tra tự động trước khi merge. |
| ☐ | [08. CI: build image và đẩy lên GHCR](08-ci-image.md) | Merge vào `main` là có image mới, gắn với đúng commit đó. |

### Phần 4. Kubernetes

| Xong | Plan | Kết quả |
| --- | --- | --- |
| ☐ | [09. Tạo cluster bằng kind](09-kind.md) | Có một cluster 1 control plane và 2 worker trên máy. Đây là môi trường prod. |
| ☐ | [10. Deploy app và PostgreSQL](10-k8s-app.md) | Cả hệ thống chạy trên Kubernetes bằng manifest tự viết tay. |
| ☐ | [11. Health check: liveness, readiness, startup](11-health-check.md) | Giải thích được từng loại probe, và tận mắt thấy điều gì xảy ra khi từng loại thất bại. |
| ☐ | [12. Mở app ra ngoài bằng Gateway API](12-gateway.md) | Truy cập app qua một cửa vào duy nhất, không cần `port-forward`. |

### Phần 5. Helm

| Xong | Plan | Kết quả |
| --- | --- | --- |
| ☐ | [13. Gom manifest thành Helm chart](13-helm.md) | Một chart dùng cho cả hai service, không phải chép manifest. |

### Phần 6. CD với GitOps

| Xong | Plan | Kết quả |
| --- | --- | --- |
| ☐ | [14. Cài Argo CD](14-argocd.md) | Git là chuẩn: sửa file trong Git thì prod tự đổi theo. |
| ☐ | [15. Đưa bản mới lên prod và rollback](15-release.md) | Lên prod là merge một pull request, quay về bản cũ là `git revert`. |

### Phần 7. Vault

| Xong | Plan | Kết quả |
| --- | --- | --- |
| ☐ | [16. Vault: cất secret và đưa vào app](16-vault.md) | App lấy mật khẩu từ Vault, trong Git chỉ còn tên của secret. |

### Phần 8. Observability

| Xong | Plan | Kết quả |
| --- | --- | --- |
| ☐ | [17. Metrics: OpenTelemetry, Prometheus, Grafana](17-metrics.md) | Xem được số request, tỉ lệ lỗi và latency của từng service. |
| ☐ | [18. Log: Elasticsearch](18-logs.md) | Tìm log của mọi pod ở một chỗ, kể cả pod đã chết. |
| ☐ | [19. Tracing: Jaeger](19-tracing.md) | Nhìn một request thấy ngay thời gian nằm ở `orders`, `payments` hay database. |
| ☐ | [20. Dashboard: four golden signals và USE](20-dashboard.md) | Một màn hình trả lời được: user có ổn không, và nếu không thì do tài nguyên nào. |
| ☐ | [21. Alert](21-alert.md) | Được báo khi user bị ảnh hưởng, không báo khi chỉ có CPU cao. |

### Phần 9. Hiệu năng: giả lập, đo, tìm, sửa

| Xong | Plan | Kết quả |
| --- | --- | --- |
| ☐ | [22. Sự cố 1: dịch vụ ngoài bị chậm](22-slow-partner.md) | Từ một request chậm, chỉ ra được là do đối tác, rồi sửa để user không phải chờ. |
| ☐ | [23. Sự cố 2: database thiếu index](23-missing-index.md) | Từ một request chậm, chỉ ra được câu truy vấn gây chậm, rồi sửa bằng index. |
| ☐ | [24. Sự cố 3: hết CPU](24-cpu.md) | Từ một request chậm, chỉ ra được đoạn code tốn CPU, rồi sửa. |
| ☐ | [25. Tăng tải và HPA](25-hpa.md) | Tải tăng thì tự thêm pod, tải giảm thì tự bớt, và nhìn thấy việc đó trên dashboard. |

## Lưu ý về RAM

Máy có 14 GB. Từ phần 8, cluster chạy thêm Elasticsearch, Jaeger, Prometheus và Grafana nên sẽ chật. Mỗi thứ chạy một bản, đặt giới hạn bộ nhớ, và đóng trình duyệt khi làm.

## Không làm trong dự án này

- **Bảo mật nâng cao:** RBAC, NetworkPolicy, SBOM, ký image, quét lỗ hổng, thay secret định kỳ.
- **Vận hành:** on-call, postmortem, chaos engineering, xử lý sự cố bảo mật.
- **Triển khai:** Ansible, blue-green, canary, feature flag, platform engineering.
- **Hiệu năng chuyên sâu:** stress test, soak test, flame graph, memory profile.
