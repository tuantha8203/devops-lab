import { createHmac, pbkdf2Sync } from "node:crypto";
import type { Order } from "./db.ts";

export interface Receipt {
  order_id: string;
  customer_id: string;
  amount: number;
  status: string;
  signature: string;
}

// Cố tình viết chậm: khóa ký luôn giống nhau nhưng lại được tính lại ở mỗi request,
// bằng hàm đồng bộ nên chặn cả những request khác. Plan 23 dùng chỗ này để tập tìm
// đoạn code tốn CPU.
function deriveSigningKey(secret: string): Buffer {
  return pbkdf2Sync(secret, "receipt-signing-key", 200_000, 32, "sha512");
}

export function buildReceipt(order: Order, secret: string): Receipt {
  const key = deriveSigningKey(secret);
  const content = `${order.id}|${order.customer_id}|${order.amount}|${order.status}`;
  return {
    order_id: order.id,
    customer_id: order.customer_id,
    amount: order.amount,
    status: order.status,
    signature: createHmac("sha256", key).update(content).digest("hex"),
  };
}
