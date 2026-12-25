import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { buildApp } from "../src/app.ts";
import { loadConfig } from "../src/config.ts";

function startApp(t: TestContext, env: Record<string, string> = {}) {
  const app = buildApp(loadConfig({ LOG_LEVEL: "silent", ...env }));
  t.after(() => app.close());
  return app;
}

const validCharge = { order_id: "ord_1", amount: 150_000 };

test("trừ tiền thành công thì trả 201 và mã giao dịch", async (t) => {
  const res = await startApp(t).inject({ method: "POST", url: "/charges", payload: validCharge });
  assert.equal(res.statusCode, 201);
  const body = res.json();
  assert.match(body.charge_id, /^ch_/);
  assert.equal(body.order_id, "ord_1");
  assert.equal(body.amount, 150_000);
  assert.equal(body.status, "succeeded");
});

test("đối tác luôn lỗi thì trả 502", async (t) => {
  const app = startApp(t, { PARTNER_ERROR_RATE: "1" });
  const res = await app.inject({ method: "POST", url: "/charges", payload: validCharge });
  assert.equal(res.statusCode, 502);
  assert.equal(res.json().error, "partner_error");
});

test("PARTNER_DELAY_MS làm request chậm lại", async (t) => {
  const app = startApp(t, { PARTNER_DELAY_MS: "200" });
  const startedAt = performance.now();
  const res = await app.inject({ method: "POST", url: "/charges", payload: validCharge });
  assert.equal(res.statusCode, 201);
  // Chừa vài mili giây, vì timer có thể chạy sớm hơn một chút.
  assert.ok(performance.now() - startedAt >= 190);
});

for (const [name, payload] of [
  ["thiếu amount", { order_id: "ord_1" }],
  ["thiếu order_id", { amount: 1000 }],
  ["order_id rỗng", { order_id: "", amount: 1000 }],
  ["amount bằng 0", { order_id: "ord_1", amount: 0 }],
  ["amount là số lẻ", { order_id: "ord_1", amount: 10.5 }],
  ["amount là chuỗi", { order_id: "ord_1", amount: "1000" }],
] as const) {
  test(`từ chối dữ liệu sai: ${name}`, async (t) => {
    const res = await startApp(t).inject({ method: "POST", url: "/charges", payload });
    assert.equal(res.statusCode, 400);
  });
}

test("health check trả 200", async (t) => {
  const app = startApp(t);
  for (const url of ["/health/live", "/health/ready"]) {
    assert.equal((await app.inject(url)).statusCode, 200, url);
  }
});
