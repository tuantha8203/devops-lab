// Integration test: PostgreSQL thật, payments giả lập.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { RequestListener } from "node:http";
import { after, before, test, type TestContext } from "node:test";
import { buildApp } from "../src/app.ts";
import { loadConfig } from "../src/config.ts";
import { createTestDatabase, migrate, startFakePayments, unusedUrl, type TestDatabase } from "./helpers.ts";

let database: TestDatabase | undefined;

before(async () => {
  database = await createTestDatabase();
  await migrate(database.url);
});
after(() => database?.drop());

const succeed: RequestListener = (_req, res) => {
  res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify({ charge_id: "ch_test" }));
};

async function startApp(t: TestContext, payments: RequestListener | string = succeed) {
  const paymentsUrl = typeof payments === "string" ? payments : await startFakePayments(t, payments);
  const app = buildApp(
    loadConfig({
      LOG_LEVEL: "silent",
      RECEIPT_SECRET: "test",
      DATABASE_URL: database!.url,
      PAYMENTS_URL: paymentsUrl,
      PAYMENTS_TIMEOUT_MS: "300",
    }),
  );
  t.after(() => app.close());
  // Mỗi test một khách riêng, để các test không thấy đơn của nhau.
  const customerId = `cus_${randomUUID()}`;
  const createOrder = (amount = 150_000) =>
    app.inject({ method: "POST", url: "/orders", payload: { customer_id: customerId, amount } });
  return { app, customerId, createOrder };
}

test("chạy migrate lần hai thì không làm gì thêm", async () => {
  assert.match(await migrate(database!.url), /không có migration mới/);
});

test("hai migrate chạy cùng lúc trên database trống thì cả hai đều thành công", async (t) => {
  const empty = await createTestDatabase();
  t.after(() => empty.drop());
  const outputs = await Promise.all([migrate(empty.url), migrate(empty.url)]);
  assert.equal(outputs.filter((o) => o.includes("không có migration mới")).length, 1);
});

test("tạo đơn thành công, đọc lại đúng đơn đó", async (t) => {
  let received = "";
  const { app, customerId, createOrder } = await startApp(t, (req, res) => {
    req.on("data", (chunk) => (received += chunk));
    req.on("end", () => succeed(req, res));
  });

  const created = await createOrder(150_000);
  assert.equal(created.statusCode, 201);
  const order = created.json();
  assert.equal(order.status, "paid");
  assert.equal(order.charge_id, "ch_test");
  assert.equal(order.customer_id, customerId);
  assert.deepEqual(JSON.parse(received), { order_id: order.id, amount: 150_000 });

  const read = await app.inject(`/orders/${order.id}`);
  assert.equal(read.statusCode, 200);
  assert.deepEqual(read.json(), order);
});

test("đối tác báo lỗi thì trả 502, đơn thành failed", async (t) => {
  const { app, createOrder } = await startApp(t, (_req, res) => {
    res.writeHead(502, { "content-type": "application/json" }).end(JSON.stringify({ error: "partner_error" }));
  });
  const res = await createOrder();
  assert.equal(res.statusCode, 502);
  assert.equal(res.json().error, "partner_error");
  assert.equal((await app.inject(`/orders/${res.json().order.id}`)).json().status, "failed");
});

test("payments không chạy thì trả 503, đơn thành failed", async (t) => {
  const { app, createOrder } = await startApp(t, await unusedUrl());
  const res = await createOrder();
  assert.equal(res.statusCode, 503);
  assert.equal((await app.inject(`/orders/${res.json().order.id}`)).json().status, "failed");
});

test("payments chậm quá thì trả 202, đơn giữ pending vì chưa rõ đã trừ tiền chưa", async (t) => {
  let calls = 0;
  const { app, createOrder } = await startApp(t, () => void calls++);
  const res = await createOrder();
  assert.equal(res.statusCode, 202);
  assert.equal(res.json().status, "pending");
  assert.deepEqual((await app.inject(`/orders/${res.json().id}`)).json(), res.json());
  assert.equal(calls, 1, "không được tự gọi lại");
});

test("payments trả lỗi lạ thì đơn giữ pending", async (t) => {
  const { app, createOrder } = await startApp(t, (_req, res) => void res.writeHead(500).end("hỏng"));
  const res = await createOrder();
  assert.equal(res.statusCode, 502);
  assert.equal((await app.inject(`/orders/${res.json().order.id}`)).json().status, "pending");
});

test("danh sách đơn: đúng khách, mới nhất trước, có phân trang", async (t) => {
  const { app, customerId, createOrder } = await startApp(t);
  const ids: string[] = [];
  for (const amount of [1000, 2000, 3000]) ids.push((await createOrder(amount)).json().id);
  await app.inject({ method: "POST", url: "/orders", payload: { customer_id: `cus_${randomUUID()}`, amount: 1 } });

  const page = async (query: string) => {
    const body = (await app.inject(`/orders?customer_id=${customerId}&${query}`)).json();
    return { ids: body.orders.map((o: { id: string }) => o.id), has_more: body.has_more };
  };
  assert.deepEqual(await page("limit=2"), { ids: [ids[2], ids[1]], has_more: true });
  assert.deepEqual(await page("limit=2&offset=2"), { ids: [ids[0]], has_more: false });
  assert.deepEqual(await page("limit=3"), { ids: ids.toReversed(), has_more: false });
});

test("biên lai: đơn đã trả tiền thì có, chữ ký luôn giống nhau", async (t) => {
  const { app, createOrder } = await startApp(t);
  const { id } = (await createOrder()).json();
  const first = await app.inject(`/orders/${id}/receipt`);
  assert.equal(first.statusCode, 200);
  assert.match(first.json().signature, /^[0-9a-f]{64}$/);
  assert.deepEqual((await app.inject(`/orders/${id}/receipt`)).json(), first.json());
});

test("biên lai: đơn chưa trả tiền thì trả 409", async (t) => {
  const { app, createOrder } = await startApp(t, await unusedUrl());
  const { id } = (await createOrder()).json().order;
  assert.equal((await app.inject(`/orders/${id}/receipt`)).statusCode, 409);
});

test("đơn không tồn tại thì trả 404", async (t) => {
  const { app } = await startApp(t);
  assert.equal((await app.inject(`/orders/${randomUUID()}`)).statusCode, 404);
  assert.equal((await app.inject(`/orders/${randomUUID()}/receipt`)).statusCode, 404);
});

test("database sẵn sàng thì /health/ready trả 200", async (t) => {
  const { app } = await startApp(t);
  assert.equal((await app.inject("/health/ready")).statusCode, 200);
});
