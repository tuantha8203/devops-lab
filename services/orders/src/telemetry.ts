import { HttpInstrumentation } from "@opentelemetry/instrumentation-http";
import { PgInstrumentation } from "@opentelemetry/instrumentation-pg";
import { UndiciInstrumentation } from "@opentelemetry/instrumentation-undici";
import { AggregationType } from "@opentelemetry/sdk-metrics";
import { startNodeSdk } from "@opentelemetry/sdk-node";

// File này phải được import đầu tiên, trước Fastify và pg, thì mới gắn được trace vào chúng.
//
// Cấu hình nằm hết ở các biến OTEL_* chuẩn. Không khai báo địa chỉ Collector thì tắt hẳn:
// chạy trên máy hay chạy test không cần Collector.
const sdk = process.env.OTEL_EXPORTER_OTLP_ENDPOINT
  ? startNodeSdk({
      // Tên service và tên pod lấy từ OTEL_RESOURCE_ATTRIBUTES, không cần tự dò.
      resourceDetectors: [],
      instrumentations: [
        new HttpInstrumentation({
          // Health check được gọi vài giây một lần, không cần trace.
          ignoreIncomingRequestHook: (request) => request.url?.startsWith("/health/") ?? false,
          disableOutgoingRequestInstrumentation: true,
        }),
        // fetch() của Node chạy bằng undici. Nhờ cái này mà payments nối tiếp được trace của orders.
        new UndiciInstrumentation({ requireParentforSpans: true }),
        // Câu SELECT 1 của health check không nằm trong request nào được trace, nên bị bỏ qua.
        new PgInstrumentation({ requireParentSpan: true }),
      ],
      // Các thư viện trên cũng tự phát ra metric trùng tên với metric trong metrics.ts. Bỏ đi, chỉ lấy trace.
      views: ["http", "undici", "pg"].map((name) => ({
        meterName: `@opentelemetry/instrumentation-${name}`,
        aggregation: { type: AggregationType.DROP },
      })),
    })
  : undefined;

// Gửi nốt trace và số liệu cuối. Collector hỏng thì cũng không được giữ app lại lúc đang tắt.
export async function stopTelemetry(): Promise<void> {
  if (!sdk) return;
  await Promise.race([
    sdk.shutdown().catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 3_000).unref()),
  ]);
}
