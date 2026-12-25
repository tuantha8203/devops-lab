# Plan 21 · Alert

**Phần 8. Observability**

**Mục tiêu:** Được báo khi user bị ảnh hưởng, không báo khi chỉ có CPU cao.

## Làm gì

- [ ] Alert 1: tỉ lệ lỗi của `orders` trên 5% trong 5 phút
- [ ] Alert 2: p95 của `POST /orders` trên 1 giây trong 5 phút
- [ ] Gửi về một kênh chat (Telegram, Discord hoặc Slack). Token của kênh cất trong Vault
- [ ] Mỗi alert kèm link tới dashboard

## File tạo hoặc sửa

`infra/monitoring/alerts/` ở repo `devops-lab-gitops`

## Xong khi

- [ ] Đặt `PARTNER_ERROR_RATE=0.5` qua Git và gửi request đều: nhận được tin nhắn báo lỗi
- [ ] Đặt lại như cũ: nhận được tin nhắn báo đã hết
- [ ] CPU cao mà request vẫn nhanh thì không báo

**Commit:** `feat: thêm alert theo tỉ lệ lỗi và latency`

---

← [Plan 20](20-dashboard.md) · [Mục lục](README.md) · [Plan 22](22-slow-partner.md) →
