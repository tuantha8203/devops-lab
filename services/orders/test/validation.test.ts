// Unit test: không cần database. Địa chỉ database trỏ vào cổng không ai nghe, nên
// request nào lọt qua bước kiểm tra đầu vào sẽ ra 503 chứ không phải 400.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { buildApp } from "../src/app.ts";
import { loadConfig } from "../src/config.ts";

function startApp(t: TestContext) {
  const app = buildApp(
    loadConfig({ LOG_LEVEL: "silent", RECEIPT_SECRET: "test", DATABASE_URL: "postgres://app:app@127.0.0.1:1/app" }),
  );
  t.after(() => app.close());
  return app;
}

for (const [name, payload] of [
  ["thiếu customer_id", { amount: 1000 }],
  ["customer_id rỗng", { customer_id: "", amount: 1000 }],
  ["thiếu amount", { customer_id: "cus_1" }],
  ["amount bằng 0", { customer_id: "cus_1", amount: 0 }],
  ["amount âm", { customer_id: "cus_1", amount: -1 }],
  ["amount là số lẻ", { customer_id: "cus_1", amount: 10.5 }],
  ["amount là chuỗi", { customer_id: "cus_1", amount: "1000" }],
  ["amount quá lớn", { customer_id: "cus_1", amount: 2_000_000_001 }],
] as const) {
  test(`POST /orders từ chối: ${name}`, async (t) => {
    const res = await startApp(t).inject({ method: "POST", url: "/orders", payload });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error, "bad_request");
  });
}

for (const url of [
  "/orders",
  "/orders?customer_id=cus_1&limit=0",
  "/orders?customer_id=cus_1&limit=101",
  "/orders?customer_id=cus_1&offset=-1",
  "/orders/khong-phai-uuid",
]) {
  test(`GET ${url} bị từ chối`, async (t) => {
    assert.equal((await startApp(t).inject(url)).statusCode, 400);
  });
}

test("database không kết nối được: live vẫn 200, ready và các route khác trả 503", async (t) => {
  const app = startApp(t);
  assert.equal((await app.inject("/health/live")).statusCode, 200);
  assert.equal((await app.inject("/health/ready")).statusCode, 503);
  const res = await app.inject({ method: "POST", url: "/orders", payload: { customer_id: "cus_1", amount: 1000 } });
  assert.equal(res.statusCode, 503);
  assert.equal(res.json().error, "database_unavailable");
});
