import { metrics } from "@opentelemetry/api";
import { AggregationTemporality, InMemoryMetricExporter, MeterProvider, PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { buildApp } from "../src/app.ts";
import { loadConfig } from "../src/config.ts";

const exporter = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
const provider = new MeterProvider({
  readers: [new PeriodicExportingMetricReader({ exporter, exportIntervalMillis: 60_000 })],
});
metrics.setGlobalMeterProvider(provider);
after(() => provider.shutdown());

async function collect() {
  exporter.reset();
  await provider.forceFlush();
  const all = exporter.getMetrics().flatMap((r) => r.scopeMetrics).flatMap((s) => s.metrics);
  return (name: string) => all.find((m) => m.descriptor.name === name)?.dataPoints ?? [];
}

// Cổng 1 không có database, nên mọi truy vấn đều lỗi kết nối ngay.
const config = loadConfig({
  LOG_LEVEL: "silent",
  RECEIPT_SECRET: "test",
  DATABASE_URL: "postgres://app:app@127.0.0.1:1/app",
});

test("label là mẫu đường dẫn, không chứa mã đơn", async () => {
  const app = buildApp(config);
  await app.inject("/orders/00000000-0000-4000-8000-000000000000");
  await app.inject("/khong-co");

  const points = (await collect())("http.server.request.duration");
  assert.deepEqual(
    points.map((p) => p.attributes),
    [
      { "http.request.method": "GET", "http.route": "/orders/:id", "http.response.status_code": 503 },
      { "http.request.method": "GET", "http.route": "unknown", "http.response.status_code": 404 },
    ],
  );
  await app.close();
});

test("có số liệu của connection pool và số lần lỗi database", async () => {
  const app = buildApp(config);
  await app.inject("/orders/00000000-0000-4000-8000-000000000000");

  const get = await collect();
  assert.equal(get("db.client.connection.max")[0]?.value, 10);
  assert.equal(get("db.client.connection.pending_requests")[0]?.value, 0);
  assert.deepEqual(
    get("db.client.connection.count").map((p) => [p.attributes["db.client.connection.state"], p.value]),
    [
      ["used", 0],
      ["idle", 0],
    ],
  );
  assert.ok((get("db.client.connection.failures")[0]?.value as number) >= 1);
  await app.close();
});
