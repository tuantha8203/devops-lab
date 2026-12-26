// Thư viện gắn trace vào Fastify, fetch và pg từ bên ngoài, nâng phiên bản là có thể ngừng chạy mà không báo lỗi.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { json, text } from "node:stream/consumers";
import { after, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { createTestDatabase, migrate, startFakePayments, type TestDatabase } from "./helpers.ts";

async function freePort(): Promise<number> {
  const server = createServer();
  await once(server.listen(0, "127.0.0.1"), "listening");
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

interface Span {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
}

// Chạy service thật với một Collector giả, trả về những gì nó gửi ra sau khi tắt.
async function runService(env: Record<string, string>, use: (url: string) => Promise<void>) {
  const spans: Span[] = [];
  const metricNames: string[] = [];
  const collector = createServer(async (req, res) => {
    const body = await json(req) as {
      resourceSpans?: { scopeSpans: { spans: Span[] }[] }[];
      resourceMetrics?: { scopeMetrics: { metrics: { name: string }[] }[] }[];
    };
    for (const r of body.resourceSpans ?? []) for (const s of r.scopeSpans) spans.push(...s.spans);
    for (const r of body.resourceMetrics ?? []) {
      for (const s of r.scopeMetrics) metricNames.push(...s.metrics.map((m) => m.name));
    }
    res.writeHead(200, { "content-type": "application/json" }).end("{}");
  });
  await once(collector.listen(0, "127.0.0.1"), "listening");
  const port = await freePort();

  const child = spawn(process.execPath, [fileURLToPath(new URL("../src/index.ts", import.meta.url))], {
    env: {
      ...process.env,
      PORT: String(port),
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${(collector.address() as AddressInfo).port}`,
      OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
      OTEL_LOGS_EXPORTER: "none",
      ...env,
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const exited = once(child, "exit");
  const output = text(child.stdout);
  try {
    const url = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 100; i++) {
      if (await fetch(`${url}/health/live`).then((r) => r.ok, () => false)) break;
      await sleep(100);
    }
    await use(url);
  } finally {
    child.kill("SIGTERM");
    await exited;
    collector.closeAllConnections();
    collector.close();
  }
  const logs = (await output).split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Record<string, unknown>);
  return { spans, metricNames, logs };
}

let database: TestDatabase | undefined;
before(async () => {
  database = await createTestDatabase();
  await migrate(database.url);
});
after(() => database?.drop());

test("một trace có đủ request, database, payments và biên lai", async (t) => {
  let traceparent: string | undefined;
  const paymentsUrl = await startFakePayments(t, (req, res) => {
    traceparent = req.headers.traceparent as string | undefined;
    res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify({ charge_id: "ch_test" }));
  });
  const env = {
    DATABASE_URL: database!.url,
    RECEIPT_SECRET: "test",
    PAYMENTS_URL: paymentsUrl,
    // Số liệu của pool chỉ có khi app đang chạy, nên phải gửi ít nhất một lần trước lúc tắt.
    OTEL_METRIC_EXPORT_INTERVAL: "100",
    OTEL_METRIC_EXPORT_TIMEOUT: "100",
  };
  const { spans, metricNames, logs } = await runService(env, async (url) => {
    await fetch(`${url}/health/ready`);
    const res = await fetch(`${url}/orders`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ customer_id: "cus_1", amount: 1000 }),
    });
    assert.equal(res.status, 201);
    const { id } = (await res.json()) as { id: string };
    assert.equal((await fetch(`${url}/orders/${id}/receipt`)).status, 200);
    await sleep(500);
  });

  // Chỉ có hai request gốc, nghĩa là health check không bị trace.
  const roots = spans.filter((s) => !s.parentSpanId).map((s) => s.name);
  assert.deepEqual(roots.sort(), ["GET /orders/:id/receipt", "POST /orders"]);

  const create = spans.find((s) => s.name === "POST /orders")!;
  const names = spans.filter((s) => s.traceId === create.traceId).map((s) => s.name);
  assert.ok(names.some((n) => n.includes("INSERT")), names.join());
  assert.ok(names.some((n) => n.includes("UPDATE")), names.join());
  assert.ok(spans.some((s) => s.name === "receipt.build"));
  assert.equal(traceparent?.split("-")[1], create.traceId);

  for (const msg of ["đã gọi payments", "request xong"]) {
    assert.equal(logs.find((l) => l.msg === msg)?.trace_id, create.traceId, msg);
  }
  // Metric trùng tên do thư viện tự phát ra đã bị bỏ.
  assert.deepEqual([...new Set(metricNames)].sort(), [
    "db.client.connection.count",
    "db.client.connection.failures",
    "db.client.connection.max",
    "db.client.connection.pending_requests",
    "http.server.request.duration",
  ]);
});
