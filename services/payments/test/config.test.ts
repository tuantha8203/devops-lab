import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConfig } from "../src/config.ts";

test("không đặt biến nào thì dùng giá trị mặc định", () => {
  assert.deepEqual(loadConfig({}), {
    host: "0.0.0.0",
    port: 8081,
    logLevel: "info",
    partnerDelayMs: 0,
    partnerErrorRate: 0,
  });
});

test("đọc đúng giá trị từ biến môi trường", () => {
  const config = loadConfig({ PARTNER_DELAY_MS: "1500", PARTNER_ERROR_RATE: "0.25" });
  assert.equal(config.partnerDelayMs, 1500);
  assert.equal(config.partnerErrorRate, 0.25);
});

for (const env of [
  { PARTNER_ERROR_RATE: "1.5" },
  { PARTNER_ERROR_RATE: "-0.1" },
  { PARTNER_DELAY_MS: "abc" },
  { PORT: "70000" },
]) {
  test(`từ chối cấu hình sai: ${JSON.stringify(env)}`, () => {
    assert.throws(() => loadConfig(env), /không hợp lệ/);
  });
}
