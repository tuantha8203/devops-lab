export interface Config {
  host: string;
  port: number;
  logLevel: string;
  partnerDelayMs: number;
  partnerErrorRate: number;
}

type Env = Record<string, string | undefined>;

// Cấu hình sai thì dừng ngay lúc khởi động, thay vì chạy tiếp với giá trị lạ.
function readNumber(env: Env, name: string, fallback: number, min: number, max: number): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${name}="${raw}" không hợp lệ, phải là số từ ${min} tới ${max}`);
  }
  return value;
}

export function loadConfig(env: Env = process.env): Config {
  return {
    // Trong container phải nghe ở 0.0.0.0 thì bên ngoài mới gọi vào được.
    host: env.HOST ?? "0.0.0.0",
    port: readNumber(env, "PORT", 8081, 0, 65535),
    logLevel: env.LOG_LEVEL ?? "info",
    partnerDelayMs: readNumber(env, "PARTNER_DELAY_MS", 0, 0, 60_000),
    partnerErrorRate: readNumber(env, "PARTNER_ERROR_RATE", 0, 0, 1),
  };
}
