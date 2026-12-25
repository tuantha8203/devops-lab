import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import { readRequired } from "./config.ts";

// Chạy lần lượt các file .sql chưa chạy trong thư mục migrations.
// File có dòng đầu là "-- no-transaction" được chạy ngoài transaction, cần cho
// CREATE INDEX CONCURRENTLY; mỗi file như vậy chỉ được chứa một câu lệnh.
const MIGRATIONS_DIR = new URL("../migrations/", import.meta.url);
const LOCK_ID = 727_001;

const client = new pg.Client({
  connectionString: readRequired(process.env, "DATABASE_URL"),
  connectionTimeoutMillis: 5_000,
});

try {
  await client.connect();
  // Hai lần migrate chạy cùng lúc thì lần sau phải chờ lần trước.
  await client.query("SELECT pg_advisory_lock($1)", [LOCK_ID]);
  await client.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
  );
  const applied = new Set((await client.query<{ name: string }>("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  const pending = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql") && !applied.has(f)).sort();

  for (const name of pending) {
    const sql = await readFile(new URL(name, MIGRATIONS_DIR), "utf8");
    const useTransaction = !sql.startsWith("-- no-transaction");
    if (useTransaction) await client.query("BEGIN");
    await client.query(sql);
    await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
    if (useTransaction) await client.query("COMMIT");
    console.log(`đã chạy ${name}`);
  }
  console.log(pending.length === 0 ? "không có migration mới" : `xong ${pending.length} migration`);
} catch (err) {
  // Đóng kết nối là PostgreSQL tự hủy transaction đang dở.
  console.error("migration lỗi:", err);
  process.exitCode = 1;
} finally {
  await client.end();
}
