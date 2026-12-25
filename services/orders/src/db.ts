import pg from "pg";
import type { PoolStats } from "./metrics.ts";

export type OrderStatus = "pending" | "paid" | "failed";

export interface Order {
  id: string;
  customer_id: string;
  amount: number;
  status: OrderStatus;
  charge_id: string | null;
  created_at: Date;
}

export class DatabaseUnavailableError extends Error {}

const ORDER_COLUMNS = "id, customer_id, amount, status, charge_id, created_at";

// Lỗi do câu SQL có mã SQLSTATE. Không có mã đó, hoặc mã thuộc nhóm 08 (kết nối),
// 57 (server đang tắt), 53 (hết tài nguyên) thì coi là database không dùng được.
function isUnavailable(err: unknown): boolean {
  if (!(err instanceof pg.DatabaseError) || !err.code) return true;
  return ["08", "53", "57"].includes(err.code.slice(0, 2));
}

export interface DatabaseOptions {
  url: string;
  poolMax: number;
  onIdleError: (err: Error) => void;
  onUnavailable: () => void;
}

export class Database {
  readonly #pool: pg.Pool;
  // Kết nối riêng cho readiness. Dùng chung pool thì lúc pool đầy, mọi pod cùng bị
  // coi là chưa sẵn sàng và app sập hẳn, trong khi nó chỉ đang chậm.
  readonly #healthPool: pg.Pool;

  readonly #onUnavailable: () => void;

  constructor({ url, poolMax, onIdleError, onUnavailable }: DatabaseOptions) {
    this.#onUnavailable = onUnavailable;
    this.#pool = new pg.Pool({ connectionString: url, max: poolMax, connectionTimeoutMillis: 5_000 });
    this.#healthPool = new pg.Pool({
      connectionString: url,
      max: 1,
      connectionTimeoutMillis: 1_000,
      query_timeout: 1_000,
    });
    // Không bắt sự kiện này thì database mất kết nối là process chết theo.
    this.#pool.on("error", onIdleError);
    this.#healthPool.on("error", onIdleError);
  }

  async #query<R extends pg.QueryResultRow>(text: string, values: unknown[]): Promise<R[]> {
    try {
      return (await this.#pool.query<R>(text, values)).rows;
    } catch (err) {
      if (isUnavailable(err)) {
        this.#onUnavailable();
        throw new DatabaseUnavailableError("không dùng được database", { cause: err });
      }
      throw err;
    }
  }

  poolStats(): PoolStats {
    const { totalCount, idleCount, waitingCount, options } = this.#pool;
    return { used: totalCount - idleCount, idle: idleCount, waiting: waitingCount, max: options.max };
  }

  async ping(): Promise<void> {
    await this.#healthPool.query("SELECT 1");
  }

  async createOrder(customerId: string, amount: number): Promise<Order> {
    const [order] = await this.#query<Order>(
      `INSERT INTO orders (customer_id, amount) VALUES ($1, $2) RETURNING ${ORDER_COLUMNS}`,
      [customerId, amount],
    );
    return order!;
  }

  async setStatus(id: string, status: OrderStatus, chargeId: string | null): Promise<Order> {
    const [order] = await this.#query<Order>(
      `UPDATE orders SET status = $2, charge_id = $3, updated_at = now() WHERE id = $1 RETURNING ${ORDER_COLUMNS}`,
      [id, status, chargeId],
    );
    return order!;
  }

  async getOrder(id: string): Promise<Order | undefined> {
    const [order] = await this.#query<Order>(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1`, [id]);
    return order;
  }

  async listOrders(customerId: string, limit: number, offset: number): Promise<Order[]> {
    return this.#query<Order>(
      `SELECT ${ORDER_COLUMNS} FROM orders WHERE customer_id = $1
       ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
      [customerId, limit, offset],
    );
  }

  async close(): Promise<void> {
    await Promise.all([this.#pool.end(), this.#healthPool.end()]);
  }
}
