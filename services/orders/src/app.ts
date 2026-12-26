import Fastify, { LogController, type FastifyInstance } from "fastify";
import type { Config } from "./config.ts";
import { Database, DatabaseUnavailableError } from "./db.ts";
import { createRequestMetrics, observePool } from "./metrics.ts";
import { charge } from "./payments.ts";
import { buildReceipt, deriveSigningKey } from "./receipt.ts";
import { inSpan, nameRequestSpan, traceFields } from "./tracing.ts";

const createOrderSchema = {
  type: "object",
  required: ["customer_id", "amount"],
  properties: {
    customer_id: { type: "string", minLength: 1, maxLength: 64 },
    amount: { type: "integer", minimum: 1, maximum: 2_000_000_000 },
  },
};

const orderIdSchema = {
  type: "object",
  required: ["id"],
  properties: { id: { type: "string", format: "uuid" } },
};

// Tham số trên URL luôn là chuỗi, nên kiểm tra bằng pattern rồi tự đổi sang số.
const listOrdersSchema = {
  type: "object",
  required: ["customer_id"],
  properties: {
    customer_id: { type: "string", minLength: 1, maxLength: 64 },
    limit: { type: "string", pattern: "^([1-9][0-9]?|100)$", default: "20" },
    offset: { type: "string", pattern: "^[0-9]{1,7}$", default: "0" },
  },
};

const PAYMENT_ERRORS = {
  partner_error: { status: 502, message: "Đối tác thanh toán báo lỗi, đơn chưa được thanh toán" },
  payments_unavailable: { status: 503, message: "Không kết nối được dịch vụ thanh toán, đơn chưa được thanh toán" },
  payments_error: { status: 502, message: "Chưa rõ kết quả thanh toán, đơn đang chờ xác nhận" },
} as const;

export function buildApp(config: Config): FastifyInstance {
  const app = Fastify({
    logger: {
      level: config.logLevel,
      base: { service: "orders" },
      messageKey: "msg",
      timestamp: () => `,"time":"${new Date().toISOString()}"`,
      formatters: { level: (label) => ({ level: label }) },
      mixin: traceFields,
    },
    // Tự ghi một dòng cho mỗi request ở hook onResponse bên dưới.
    logController: new LogController({ disableRequestLogging: true }),
    ajv: { customOptions: { coerceTypes: false } },
    // Đang tắt vẫn phục vụ nốt request vừa tới, để rolling update không rơi request.
    return503OnClosing: false,
  });

  const db = new Database({
    url: config.databaseUrl,
    poolMax: config.dbPoolMax,
    onIdleError: (err) => app.log.warn({ reason: err.message }, "mất một kết nối database"),
    onUnavailable: () => poolMetrics.connectionFailed(),
  });
  const signingKey = deriveSigningKey(config.receiptSecret);
  const poolMetrics = observePool(() => db.poolStats());

  let closing = false;
  app.addHook("preClose", async () => {
    closing = true;
  });
  // onClose chạy sau khi mọi request đã xong, nên lúc này mới đóng database.
  app.addHook("onClose", async () => {
    poolMetrics.stop();
    await db.close();
  });

  app.addHook("onRequest", async (request) => {
    nameRequestSpan(request.method, request.routeOptions.url);
  });

  const recordRequest = createRequestMetrics();
  app.addHook("onResponse", async (request, reply) => {
    const route = request.routeOptions.url;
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

  app.setErrorHandler<Error & { statusCode?: number }>((err, request, reply) => {
    if (err instanceof DatabaseUnavailableError) {
      request.log.error({ reason: (err.cause as Error).message }, err.message);
      return reply.code(503).send({ error: "database_unavailable", message: "Tạm thời không dùng được database" });
    }
    if (err.statusCode && err.statusCode < 500) {
      return reply.code(err.statusCode).send({ error: "bad_request", message: err.message });
    }
    request.log.error({ err }, "lỗi không mong đợi");
    return reply.code(500).send({ error: "internal_error", message: "Lỗi hệ thống" });
  });

  // Chỉ kiểm tra chính process, không gọi database.
  app.get("/health/live", async () => ({ status: "ok" }));

  // Không gọi payments: payments hỏng thì khách vẫn phải xem được đơn cũ.
  app.get("/health/ready", async (request, reply) => {
    if (closing) return reply.code(503).send({ status: "closing" });
    try {
      await db.ping();
      return { status: "ok" };
    } catch (err) {
      request.log.warn({ reason: (err as Error).message }, "chưa sẵn sàng: không gọi được database");
      return reply.code(503).send({ status: "database_unavailable" });
    }
  });

  app.post<{ Body: { customer_id: string; amount: number } }>(
    "/orders",
    { schema: { body: createOrderSchema } },
    async (request, reply) => {
      const { customer_id, amount } = request.body;
      const order = await db.createOrder(customer_id, amount);

      const startedAt = performance.now();
      const result = await charge(
        { url: config.paymentsUrl, timeoutMs: config.paymentsTimeoutMs },
        order.id,
        amount,
      );
      const log = {
        order_id: order.id,
        result: result.kind,
        reason: result.kind === "charged" ? undefined : result.reason,
        // Ghi lại mã giao dịch trước khi cập nhật đơn, để còn dấu vết nếu database lỗi đúng lúc này.
        charge_id: result.kind === "charged" ? result.chargeId : undefined,
        duration_ms: Math.round(performance.now() - startedAt),
      };

      if (result.kind === "charged") {
        request.log.info(log, "đã gọi payments");
        return reply.code(201).send(await db.setStatus(order.id, "paid", result.chargeId));
      }

      // Hết giờ không có nghĩa là chưa trừ tiền: đối tác có thể vẫn xử lý xong. Nhận đơn, để
      // pending và trả lời khách ngay. Không tự gọi lại, vì có thể trừ tiền hai lần.
      if (result.reason === "payments_timeout") {
        request.log.warn(log, "đã gọi payments");
        return reply.code(202).send(order);
      }

      request.log.error(log, "đã gọi payments");
      // Không rõ kết quả thì giữ pending, vì có thể tiền đã bị trừ.
      const latest = result.kind === "declined" ? await db.setStatus(order.id, "failed", null) : order;
      const { status, message } = PAYMENT_ERRORS[result.reason];
      return reply.code(status).send({ error: result.reason, message, order: latest });
    },
  );

  app.get<{ Querystring: { customer_id: string; limit: string; offset: string } }>(
    "/orders",
    { schema: { querystring: listOrdersSchema } },
    async (request) => {
      const limit = Number(request.query.limit);
      const offset = Number(request.query.offset);
      // Lấy dư một dòng để biết còn trang sau không, khỏi phải đếm cả bảng.
      const rows = await db.listOrders(request.query.customer_id, limit + 1, offset);
      return { orders: rows.slice(0, limit), has_more: rows.length > limit };
    },
  );

  app.get<{ Params: { id: string } }>("/orders/:id", { schema: { params: orderIdSchema } }, async (request, reply) => {
    const order = await db.getOrder(request.params.id);
    return order ?? reply.code(404).send({ error: "order_not_found", message: "Không tìm thấy đơn hàng" });
  });

  app.get<{ Params: { id: string } }>(
    "/orders/:id/receipt",
    { schema: { params: orderIdSchema } },
    async (request, reply) => {
      const order = await db.getOrder(request.params.id);
      if (!order) return reply.code(404).send({ error: "order_not_found", message: "Không tìm thấy đơn hàng" });
      if (order.status !== "paid") {
        return reply.code(409).send({ error: "order_not_paid", message: "Đơn chưa thanh toán nên chưa có biên lai" });
      }
      return inSpan("receipt.build", () => buildReceipt(order, signingKey));
    },
  );

  return app;
}
