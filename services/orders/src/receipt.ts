import { createHmac, pbkdf2Sync } from "node:crypto";
import type { Order } from "./db.ts";

export interface Receipt {
  order_id: string;
  customer_id: string;
  amount: number;
  status: string;
  signature: string;
}

// Rất tốn CPU, và chạy đồng bộ nên chặn mọi request khác. Khóa chỉ phụ thuộc vào secret,
// nên tính một lần lúc khởi động rồi dùng lại, không gọi trong lúc phục vụ request.
export function deriveSigningKey(secret: string): Buffer {
  return pbkdf2Sync(secret, "receipt-signing-key", 200_000, 32, "sha512");
}

export function buildReceipt(order: Order, key: Buffer): Receipt {
  const content = `${order.id}|${order.customer_id}|${order.amount}|${order.status}`;
  return {
    order_id: order.id,
    customer_id: order.customer_id,
    amount: order.amount,
    status: order.status,
    signature: createHmac("sha256", key).update(content).digest("hex"),
  };
}
