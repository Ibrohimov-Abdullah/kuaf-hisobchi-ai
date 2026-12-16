import "server-only";
import { sql, num } from "./db";
import { hmac, canonical, stable, GENESIS_HASH } from "./crypto";

const AUDIT_LOCK = 72_002;

/** Append-only, HMAC-chained audit log: who did what, when, from where. */
export async function audit(
  userId: number | null,
  action: string,
  details: Record<string, unknown> = {},
  ip: string | null = null,
) {
  try {
    await sql.begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(${AUDIT_LOCK})`;
      const [last] = await tx`SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1`;
      const prev: string = last?.hash ?? GENESIS_HASH;
      const [{ id }] = await tx`SELECT nextval('audit_log_id_seq') AS id`;
      const ts = new Date();
      const hash = hmac(`${prev}|${canonical({ id: num(id), ts, user_id: userId, action, details: stable(details), ip })}`);
      await tx`INSERT INTO audit_log (id, ts, user_id, action, details, ip, prev_hash, hash)
        VALUES (${num(id)}, ${ts}, ${userId}, ${action}, ${tx.json(details as never)}, ${ip}, ${prev}, ${hash})`;
    });
  } catch (e) {
    console.error("audit failed", e);
  }
}

export async function verifyAudit() {
  const rows = await sql`SELECT id, ts, user_id, action, details, ip, prev_hash, hash FROM audit_log ORDER BY id`;
  let prev = GENESIS_HASH;
  for (const r of rows) {
    const expected = hmac(
      `${prev}|${canonical({ id: num(r.id), ts: new Date(r.ts), user_id: r.user_id, action: r.action, details: stable(r.details), ip: r.ip })}`,
    );
    if (r.prev_hash !== prev || expected !== r.hash) return { ok: false, checked: rows.length, brokenAt: num(r.id) };
    prev = r.hash;
  }
  return { ok: true, checked: rows.length, brokenAt: null };
}
