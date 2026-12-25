import { startNodeSdk } from "@opentelemetry/sdk-node";

// File này phải được import đầu tiên, trước mọi file có dùng OpenTelemetry.
//
// Cấu hình nằm hết ở các biến OTEL_* chuẩn. Không khai báo địa chỉ Collector thì tắt hẳn:
// chạy trên máy hay chạy test không cần Collector.
const sdk = process.env.OTEL_EXPORTER_OTLP_ENDPOINT
  ? // Tên service và tên pod lấy từ OTEL_RESOURCE_ATTRIBUTES, không cần tự dò.
    startNodeSdk({ resourceDetectors: [] })
  : undefined;

// Gửi nốt số liệu cuối. Collector hỏng thì cũng không được giữ app lại lúc đang tắt.
export async function stopTelemetry(): Promise<void> {
  if (!sdk) return;
  await Promise.race([
    sdk.shutdown().catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 3_000).unref()),
  ]);
}
