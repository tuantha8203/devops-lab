# Plan 20 · Dashboard: four golden signals và USE

**Phần 8. Observability**

**Mục tiêu:** Một màn hình trả lời được: user có ổn không, và nếu không thì do tài nguyên nào.

## Làm gì

- [x] Làm hai hàng theo bảng ở dưới
- [x] Lưu dashboard thành file trong Git

## Dashboard có gì

**Hàng 1 – Four golden signals (user có ổn không?)**

| Chỉ số | Xem gì |
| --- | --- |
| Latency | p50, p95, p99 theo từng route |
| Traffic | số request mỗi giây |
| Errors | tỉ lệ request trả 5xx |
| Saturation | tài nguyên sắp đầy nhất: CPU so với limit, connection pool |

**Hàng 2 – USE (tài nguyên nào có vấn đề?)**

| Tài nguyên | Utilization | Saturation | Errors |
| --- | --- | --- | --- |
| CPU | % so với limit | tỉ lệ bị throttling | – |
| Bộ nhớ | % so với limit | – | số lần OOMKilled |
| Connection pool | số kết nối đang dùng | số request chờ kết nối | lỗi kết nối |

Cách đọc: xem hàng 1 trước để biết có vấn đề không, rồi xem hàng 2 để biết vì sao.

## File tạo hoặc sửa

`infra/monitoring/dashboards/` ở repo `devops-lab-gitops`

## Xong khi

- [x] Gửi request thì cả bốn golden signals đều có số
- [x] Đặt `PARTNER_ERROR_RATE=0.5` thì thấy tỉ lệ lỗi tăng
- [x] Xóa pod Grafana, dashboard vẫn còn

**Commit:** `feat: thêm dashboard golden signals và USE`

---

← [Plan 19](19-tracing.md) · [Mục lục](README.md) · [Plan 21](21-slow-partner.md) →
