export interface Config {
  host: string;
  port: number;
  logLevel: string;
  databaseUrl: string;
  dbPoolMax: number;
  paymentsUrl: string;
  paymentsTimeoutMs: number;
  receiptSecret: string;
}

type Env = Record<string, string | undefined>;

// Cấu hình thiếu hoặc sai thì dừng ngay lúc khởi động, thay vì lỗi giữa chừng.
export function readRequired(env: Env, name: string): string {
  const value = env[name]?.trim();
  if (!value) throw new Error(`thiếu biến môi trường ${name}`);
  return value;
}

function readInteger(env: Env, name: string, fallback: number, min: number, max: number): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name}="${raw}" không hợp lệ, phải là số nguyên từ ${min} tới ${max}`);
  }
  return value;
}

export function loadConfig(env: Env = process.env): Config {
  return {
    host: env.HOST ?? "0.0.0.0",
    port: readInteger(env, "PORT", 8080, 0, 65535),
    logLevel: env.LOG_LEVEL ?? "info",
    databaseUrl: readRequired(env, "DATABASE_URL"),
    dbPoolMax: readInteger(env, "DB_POOL_MAX", 10, 1, 100),
    paymentsUrl: env.PAYMENTS_URL ?? "http://localhost:8081",
    // Cố tình để dài: plan 22 dùng chỗ này để tập xử lý dịch vụ ngoài bị chậm.
    paymentsTimeoutMs: readInteger(env, "PAYMENTS_TIMEOUT_MS", 10_000, 1, 60_000),
    receiptSecret: readRequired(env, "RECEIPT_SECRET"),
  };
}
