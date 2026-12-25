import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConfig } from "../src/config.ts";

const required = { DATABASE_URL: "postgres://localhost/app", RECEIPT_SECRET: "test" };

test("chỉ đặt biến bắt buộc thì phần còn lại dùng mặc định", () => {
  const config = loadConfig(required);
  assert.equal(config.port, 8080);
  assert.equal(config.dbPoolMax, 10);
  assert.equal(config.paymentsTimeoutMs, 10_000);
});

for (const name of ["DATABASE_URL", "RECEIPT_SECRET"]) {
  test(`thiếu ${name} thì báo lỗi ngay`, () => {
    assert.throws(() => loadConfig({ ...required, [name]: "" }), new RegExp(name));
  });
}

for (const env of [{ PORT: "abc" }, { DB_POOL_MAX: "0" }, { PAYMENTS_TIMEOUT_MS: "1.5" }]) {
  test(`từ chối cấu hình sai: ${JSON.stringify(env)}`, () => {
    assert.throws(() => loadConfig({ ...required, ...env }), /không hợp lệ/);
  });
}
