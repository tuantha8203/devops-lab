CREATE TABLE orders (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id text        NOT NULL,
  amount      integer     NOT NULL CHECK (amount > 0),
  status      text        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  charge_id   text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Cố tình KHÔNG tạo index cho customer_id: plan 23 dùng chỗ này để tập tìm câu truy vấn chậm.
