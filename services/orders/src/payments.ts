// Ba kết quả khác nhau, vì cách xử lý đơn khác nhau:
// - charged:  đã trừ tiền
// - declined: chắc chắn chưa trừ tiền
// - unknown:  không biết đã trừ hay chưa, ví dụ hết giờ chờ
export type ChargeResult =
  | { kind: "charged"; chargeId: string }
  | { kind: "declined"; reason: "partner_error" | "payments_unavailable" }
  | { kind: "unknown"; reason: "payments_timeout" | "payments_error" };

export interface PaymentsOptions {
  url: string;
  timeoutMs: number;
}

// Chưa kết nối được thì chắc chắn payments chưa nhận request.
const NOT_CONNECTED = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"]);

export async function charge(
  { url, timeoutMs }: PaymentsOptions,
  orderId: string,
  amount: number,
): Promise<ChargeResult> {
  try {
    const response = await fetch(new URL("/charges", url), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order_id: orderId, amount }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status === 201) {
      const body = (await response.json()) as { charge_id?: unknown };
      if (typeof body.charge_id === "string") return { kind: "charged", chargeId: body.charge_id };
      return { kind: "unknown", reason: "payments_error" };
    }
    const body = (await response.json().catch(() => ({}))) as { error?: unknown };
    if (body.error === "partner_error") return { kind: "declined", reason: "partner_error" };
    return { kind: "unknown", reason: "payments_error" };
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      return { kind: "unknown", reason: "payments_timeout" };
    }
    const code = ((err as Error).cause as { code?: string } | undefined)?.code;
    if (code && NOT_CONNECTED.has(code)) return { kind: "declined", reason: "payments_unavailable" };
    return { kind: "unknown", reason: "payments_error" };
  }
}
