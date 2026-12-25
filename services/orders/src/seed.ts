import pg from "pg";
import { readRequired } from "./config.ts";

// Tạo đơn mẫu: npm run seed -- 1000000. Mỗi khách có khoảng 100 đơn.
const BATCH = 100_000;
const rows = Number(process.argv[2] ?? 10_000);
if (!Number.isInteger(rows) || rows < 1 || rows > 10_000_000) {
  console.error("số dòng phải là số nguyên từ 1 tới 10000000, ví dụ: npm run seed -- 1000000");
  process.exit(1);
}

const customers = Math.max(1, Math.ceil(rows / 100));
const client = new pg.Client({
  connectionString: readRequired(process.env, "DATABASE_URL"),
  connectionTimeoutMillis: 5_000,
});

try {
  await client.connect();
  for (let done = 0; done < rows; done += BATCH) {
    const count = Math.min(BATCH, rows - done);
    await client.query(
      `INSERT INTO orders (customer_id, amount, status, charge_id, created_at)
       SELECT 'cus_' || (1 + floor(random() * $2))::int,
              (10 + floor(random() * 990))::int * 1000,
              'paid',
              'ch_seed_' || gen_random_uuid(),
              now() - random() * interval '365 days'
       FROM generate_series(1, $1::int)`,
      [count, customers],
    );
    console.log(`${done + count}/${rows}`);
  }
  // Cập nhật thống kê để PostgreSQL chọn đúng cách chạy câu truy vấn.
  await client.query("ANALYZE orders");
  console.log(`xong: ${rows} đơn, khách từ cus_1 tới cus_${customers}`);
} catch (err) {
  console.error("tạo dữ liệu mẫu lỗi:", err);
  process.exitCode = 1;
} finally {
  await client.end();
}
