import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import pg from "pg";

const run = promisify(execFile);
const MIGRATE = fileURLToPath(new URL("../src/migrate.ts", import.meta.url));

export async function migrate(databaseUrl: string): Promise<string> {
  const { stdout } = await run(process.execPath, [MIGRATE], { env: { ...process.env, DATABASE_URL: databaseUrl } });
  return stdout;
}

export interface TestDatabase {
  url: string;
  drop: () => Promise<void>;
}

// Mỗi lần chạy tạo một database riêng rồi xóa, nên không đụng tới dữ liệu đang có
// và kết quả không phụ thuộc vào lần chạy trước.
export async function createTestDatabase(): Promise<TestDatabase> {
  const adminUrl = process.env.TEST_DATABASE_URL;
  if (!adminUrl) {
    throw new Error("cần đặt TEST_DATABASE_URL, ví dụ postgres://app:app@localhost:5432/app");
  }
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = async (sql: string) => {
    const client = new pg.Client({ connectionString: adminUrl, connectionTimeoutMillis: 5_000 });
    await client.connect();
    try {
      await client.query(sql);
    } finally {
      await client.end();
    }
  };
  await admin(`CREATE DATABASE ${name}`);
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  return { url: url.href, drop: () => admin(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`) };
}

// Service payments giả, chạy trên một cổng trống bất kỳ.
export async function startFakePayments(t: TestContext, handler: RequestListener): Promise<string> {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

// Địa chỉ không có ai nghe: mở một cổng trống rồi đóng lại ngay.
// Không dùng cổng 1, vì fetch chặn sẵn các cổng đặc biệt mà không thử kết nối.
export async function unusedUrl(): Promise<string> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return `http://127.0.0.1:${port}`;
}
