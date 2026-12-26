// Thư viện gắn trace vào Fastify từ bên ngoài, nâng phiên bản là có thể ngừng chạy mà không báo lỗi.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { json, text } from "node:stream/consumers";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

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

test("nối tiếp trace của bên gọi, và log có cùng trace_id", async () => {
  const traceId = "0af7651916cd43dd8448eb211c80319c";
  const { spans, metricNames, logs } = await runService({}, async (url) => {
    const res = await fetch(`${url}/charges`, {
      method: "POST",
      headers: { "content-type": "application/json", traceparent: `00-${traceId}-b7ad6b7169203331-01` },
      body: JSON.stringify({ order_id: "o1", amount: 1000 }),
    });
    assert.equal(res.status, 201);
  });

  // Chỉ có hai span này, nghĩa là health check không bị trace.
  assert.deepEqual(spans.map((s) => s.name).sort(), ["POST /charges", "partner.charge"]);
  const [server, partner] = ["POST /charges", "partner.charge"].map((n) => spans.find((s) => s.name === n)!);
  assert.equal(server!.traceId, traceId);
  assert.equal(server!.parentSpanId, "b7ad6b7169203331");
  assert.equal(partner!.parentSpanId, server!.spanId);

  for (const msg of ["đối tác xử lý xong", "request xong"]) {
    assert.equal(logs.find((l) => l.msg === msg)?.trace_id, traceId, msg);
  }
  // Metric trùng tên do thư viện tự phát ra đã bị bỏ.
  assert.deepEqual([...new Set(metricNames)], ["http.server.request.duration"]);
});
