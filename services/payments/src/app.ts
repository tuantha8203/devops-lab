import Fastify, { LogController, type FastifyInstance } from "fastify";
import type { Config } from "./config.ts";
import { createRequestMetrics } from "./metrics.ts";
import { callPartner, PartnerError } from "./partner.ts";
import { inSpan, nameRequestSpan, traceFields } from "./tracing.ts";

interface ChargeBody {
  order_id: string;
  amount: number;
}

const chargeBodySchema = {
  type: "object",
  required: ["order_id", "amount"],
  properties: {
    order_id: { type: "string", minLength: 1, maxLength: 64 },
    amount: { type: "integer", minimum: 1 },
  },
};

export function buildApp(config: Config): FastifyInstance {
  const app = Fastify({
    logger: {
      level: config.logLevel,
      base: { service: "payments" },
      messageKey: "msg",
      timestamp: () => `,"time":"${new Date().toISOString()}"`,
      formatters: { level: (label) => ({ level: label }) },
      mixin: traceFields,
    },
    // Tự ghi một dòng cho mỗi request ở hook onResponse bên dưới.
    logController: new LogController({ disableRequestLogging: true }),
    // Không tự đổi kiểu: amount là "100" thì báo lỗi, không lặng lẽ đổi thành 100.
    ajv: { customOptions: { coerceTypes: false } },
    // Đang tắt vẫn phục vụ nốt request vừa tới, để rolling update không rơi request.
    return503OnClosing: false,
  });

  let closing = false;
  app.addHook("preClose", async () => {
    closing = true;
  });

  app.addHook("onRequest", async (request) => {
    nameRequestSpan(request.method, request.routeOptions.url);
  });

  const recordRequest = createRequestMetrics();
  app.addHook("onResponse", async (request, reply) => {
    const route = request.routeOptions.url;
    // Health check được gọi vài giây một lần, để mức debug cho khỏi ngập log.
    const level = route?.startsWith("/health/") ? "debug" : "info";
    request.log[level](
      {
        method: request.method,
        route,
        status: reply.statusCode,
        duration_ms: Math.round(reply.elapsedTime),
      },
      "request xong",
    );
    if (!route?.startsWith("/health/")) {
      recordRequest(request.method, route, reply.statusCode, reply.elapsedTime);
    }
  });

  // Process còn trả lời được là còn sống.
  app.get("/health/live", async () => ({ status: "ok" }));

  // Đang tắt thì báo chưa sẵn sàng, để không nhận thêm request mới.
  app.get("/health/ready", async (_request, reply) => {
    if (closing) return reply.code(503).send({ status: "closing" });
    return { status: "ok" };
  });

  app.post<{ Body: ChargeBody }>(
    "/charges",
    { schema: { body: chargeBodySchema } },
    async (request, reply) => {
      const { order_id, amount } = request.body;
      const startedAt = performance.now();
      const elapsed = () => Math.round(performance.now() - startedAt);

      try {
        const chargeId = await inSpan("partner.charge", () =>
          callPartner({ delayMs: config.partnerDelayMs, errorRate: config.partnerErrorRate }),
        );
        request.log.info({ order_id, duration_ms: elapsed() }, "đối tác xử lý xong");
        return reply.code(201).send({ charge_id: chargeId, order_id, amount, status: "succeeded" });
      } catch (err) {
        if (!(err instanceof PartnerError)) throw err;
        request.log.error({ order_id, duration_ms: elapsed(), reason: err.message }, "đối tác báo lỗi");
        return reply.code(502).send({ error: "partner_error", message: "Đối tác thanh toán báo lỗi" });
      }
    },
  );

  return app;
}
