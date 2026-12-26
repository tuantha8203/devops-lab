import { SpanStatusCode, trace } from "@opentelemetry/api";

// Trace đang tắt thì mọi hàm ở đây vẫn chạy bình thường, chỉ là không ghi lại gì.

// Gắn vào mọi dòng log, để từ log mở được trace và ngược lại.
export function traceFields(): { trace_id?: string; span_id?: string } {
  const span = trace.getActiveSpan()?.spanContext();
  return span ? { trace_id: span.traceId, span_id: span.spanId } : {};
}

// Đặt tên trace theo mẫu đường dẫn, ví dụ "POST /orders". Mặc định chỉ có "POST".
export function nameRequestSpan(method: string, route: string | undefined): void {
  if (!route) return;
  trace.getActiveSpan()?.updateName(`${method} ${route}`).setAttribute("http.route", route);
}

// Đo riêng một đoạn code, hiện thành một thanh trong trace.
export async function inSpan<T>(name: string, run: () => T | Promise<T>): Promise<T> {
  return trace.getTracer("app").startActiveSpan(name, async (span) => {
    try {
      return await run();
    } catch (err) {
      span.recordException(err as Error);
      span.setStatus({ code: SpanStatusCode.ERROR, message: (err as Error).message });
      throw err;
    } finally {
      span.end();
    }
  });
}
