import { stopTelemetry } from "./telemetry.ts";
import { buildApp } from "./app.ts";
import { loadConfig } from "./config.ts";

const config = loadConfig();
const app = buildApp(config);

// Tắt êm: ngừng nhận kết nối mới, làm nốt request đang dở rồi mới thoát.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, async () => {
    app.log.info({ signal }, "đang tắt");
    try {
      await app.close();
      app.log.info("đã tắt xong");
      process.exitCode = 0;
    } catch (err) {
      app.log.error({ err }, "tắt bị lỗi");
      process.exitCode = 1;
    }
    await stopTelemetry();
  });
}

try {
  await app.listen({ host: config.host, port: config.port });
  app.log.info(
    { partner_delay_ms: config.partnerDelayMs, partner_error_rate: config.partnerErrorRate },
    "payments đã sẵn sàng",
  );
} catch (err) {
  app.log.error({ err }, "không khởi động được");
  process.exitCode = 1;
}
