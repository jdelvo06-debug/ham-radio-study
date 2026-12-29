import postgres from "postgres";
import { poolerCA } from "./ca";
import type { counterConfig } from "../../count-config";

let db: ReturnType<typeof postgres> | undefined;
// The Supabase transaction pooler cannot accept pipelined statements. A
// single Postgres.js connection alone still pipelines concurrent callers.
// Issue the next statement only after the previous one has settled.
let pending = Promise.resolve();
function increment(
  config: NonNullable<ReturnType<typeof counterConfig>>,
  arrival: boolean,
) {
  db ??= postgres({
    ...config,
    port: 6543,
    database: "postgres",
    ssl: { ca: poolerCA, rejectUnauthorized: true },
    prepare: false,
    max: 1,
    idle_timeout: 10,
    connect_timeout: 2,
    fetch_types: false,
    onnotice: () => {},
  });
  const sql = db;
  const write = pending.then(async () => {
    await sql`select study_metrics.record_public_view(${arrival}::boolean)`;
  });
  // Preserve the error for this caller without blocking later counts.
  pending = write.catch(() => {});
  return write;
}

export const counter = { increment };
