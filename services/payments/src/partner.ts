import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

export class PartnerError extends Error {}

export interface PartnerOptions {
  delayMs: number;
  errorRate: number;
}

// Giả lập đối tác thanh toán: chờ một lúc, rồi thành công hoặc lỗi theo tỉ lệ.
export async function callPartner({ delayMs, errorRate }: PartnerOptions): Promise<string> {
  if (delayMs > 0) await sleep(delayMs);
  // Math.random() luôn nhỏ hơn 1, nên tỉ lệ 0 không bao giờ lỗi và tỉ lệ 1 luôn lỗi.
  if (Math.random() < errorRate) throw new PartnerError("đối tác từ chối xử lý");
  return `ch_${randomUUID()}`;
}
