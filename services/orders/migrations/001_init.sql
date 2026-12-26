CREATE TABLE orders (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id text        NOT NULL,
  amount      integer     NOT NULL CHECK (amount > 0),
  status      text        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  charge_id   text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Index cho customer_id nằm ở 002_orders_customer_id_idx.sql, thêm sau khi đo ở plan 22.
