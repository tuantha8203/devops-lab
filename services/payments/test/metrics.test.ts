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

test("đếm request theo route và mã trả về, bỏ qua health check", async () => {
  const app = buildApp(loadConfig({ LOG_LEVEL: "silent" }));
  const charge = (amount: number) =>
    app.inject({ method: "POST", url: "/charges", payload: { order_id: "o1", amount } });
  await charge(1000);
  await charge(1000);
  await charge(0);
  await app.inject("/health/live");

  const points = (await collect())("http.server.request.duration");
  const seen = points.map((p) => [p.attributes, (p.value as { count: number }).count]);
  assert.deepEqual(seen, [
    [{ "http.request.method": "POST", "http.route": "/charges", "http.response.status_code": 201 }, 2],
    [{ "http.request.method": "POST", "http.route": "/charges", "http.response.status_code": 400 }, 1],
  ]);
  await app.close();
});
