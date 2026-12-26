-- no-transaction
-- CONCURRENTLY: vẫn tạo đơn được trong lúc dựng index. Lệnh này không chạy được trong transaction.
-- Có cả created_at và id theo đúng thứ tự của GET /orders, nên không phải sắp xếp lại.
-- Bị ngắt giữa chừng thì để lại index hỏng (INVALID): DROP INDEX orders_customer_id_idx rồi chạy lại.
CREATE INDEX CONCURRENTLY orders_customer_id_idx ON orders (customer_id, created_at DESC, id DESC);
