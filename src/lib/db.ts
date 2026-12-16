import "server-only";
import postgres from "postgres";

// Tagged-template queries: every value is sent as a bound parameter,
// so SQL injection is impossible by construction.
declare global {
  var __sql: ReturnType<typeof postgres> | undefined;
}

function create() {
  // postgres.js connects lazily (on the first query), so a missing URL only matters at runtime.
  // During `next build` (Docker) there is no database: use a placeholder that is never contacted.
  const url = process.env.DATABASE_URL ?? "postgres://build@localhost:5432/unset";
  if (!process.env.DATABASE_URL && process.env.NEXT_PHASE !== "phase-production-build") console.warn("[kuaf] DATABASE_URL is not set");
  const isLocal = /localhost|127\.0\.0\.1|\.railway\.internal/.test(url);
  return postgres(url, {
    max: 10,
    ssl: isLocal ? false : "require",
    types: { bigint: postgres.BigInt },
    transform: { undefined: null },
    onnotice: () => {},
  });
}

export const sql = globalThis.__sql ?? create();
if (process.env.NODE_ENV !== "production") globalThis.__sql = sql;

/** BIGINT columns come back as bigint; convert for JSON/UI (so'm amounts stay well below 2^53). */
export function num(v: unknown): number {
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "string") return Number(v);
  return (v as number) ?? 0;
}
