import "server-only";
import type { TransactionSql } from "postgres";
import { sql, num } from "./db";
import { hmac, canonical, GENESIS_HASH, encrypt } from "./crypto";

/**
 * Tamper-evident ledger.
 * hash(n) = HMAC-SHA256(server key, hash(n-1) | canonical(row n))
 * Changing, deleting or inserting any row breaks every hash after it,
 * and without the server key nobody can recompute a valid chain.
 */

type Tx = TransactionSql<Record<string, never>>;

export interface LedgerInput {
  ts: Date;
  kind: "income" | "allocation" | "expense" | "transfer";
  amount: number;
  source_id?: number | null;
  fund_id?: number | null;
  to_fund_id?: number | null;
  parent_id?: number | null;
  counterparty?: string | null;
  description?: string;
  category?: string;
  created_by?: number | null;
}

interface HashableRow {
  id: number | bigint;
  ts: Date;
  kind: string;
  amount: number | bigint;
  source_id: number | null;
  fund_id: number | null;
  to_fund_id: number | null;
  parent_id: number | bigint | null;
  counterparty_enc: string | null;
  description: string;
  category: string;
  created_by: number | null;
}

function rowPayload(r: HashableRow) {
  return canonical({
    id: num(r.id),
    ts: new Date(r.ts),
    kind: r.kind,
    amount: num(r.amount),
    source_id: r.source_id,
    fund_id: r.fund_id,
    to_fund_id: r.to_fund_id,
    parent_id: r.parent_id === null ? null : num(r.parent_id),
    counterparty_enc: r.counterparty_enc,
    description: r.description,
    category: r.category,
    created_by: r.created_by,
  });
}

export function computeHash(prevHash: string, r: HashableRow): string {
  return hmac(`${prevHash}|${rowPayload(r)}`);
}

const LEDGER_LOCK = 72_001;

/** Append one row inside an existing transaction (serialized with an advisory lock). */
export async function appendLedger(tx: Tx, input: LedgerInput): Promise<number> {
  await tx`SELECT pg_advisory_xact_lock(${LEDGER_LOCK})`;
  const [last] = await tx`SELECT hash FROM ledger ORDER BY id DESC LIMIT 1`;
  const prevHash: string = last?.hash ?? GENESIS_HASH;
  const [{ id }] = await tx`SELECT nextval('ledger_id_seq') AS id`;
  const row: HashableRow = {
    id: num(id),
    ts: input.ts,
    kind: input.kind,
    amount: Math.round(input.amount),
    source_id: input.source_id ?? null,
    fund_id: input.fund_id ?? null,
    to_fund_id: input.to_fund_id ?? null,
    parent_id: input.parent_id ?? null,
    counterparty_enc: encrypt(input.counterparty ?? null),
    description: input.description ?? "",
    category: input.category ?? "",
    created_by: input.created_by ?? null,
  };
  const hash = computeHash(prevHash, row);
  await tx`
    INSERT INTO ledger (id, ts, kind, amount, source_id, fund_id, to_fund_id, parent_id,
      counterparty_enc, description, category, created_by, prev_hash, hash)
    VALUES (${row.id as number}, ${row.ts}, ${row.kind}, ${row.amount as number}, ${row.source_id}, ${row.fund_id},
      ${row.to_fund_id}, ${row.parent_id as number | null}, ${row.counterparty_enc}, ${row.description},
      ${row.category}, ${row.created_by}, ${prevHash}, ${hash})`;
  return num(row.id);
}

/**
 * Record income and automatically split it into funds using the source's allocation rules.
 * Rounding remainder goes to the largest share so the split always sums exactly.
 */
export async function recordIncome(
  tx: Tx,
  p: { ts: Date; source_id: number; amount: number; counterparty?: string; description?: string; created_by?: number | null },
) {
  const incomeId = await appendLedger(tx, {
    ts: p.ts,
    kind: "income",
    amount: p.amount,
    source_id: p.source_id,
    counterparty: p.counterparty,
    description: p.description ?? "",
    created_by: p.created_by,
  });
  const rules = await tx`
    SELECT fund_id, percent::float AS percent FROM allocation_rules
    WHERE source_id = ${p.source_id} ORDER BY percent DESC, fund_id`;
  const splits = splitAmount(
    p.amount,
    rules.map((r) => ({ fund_id: r.fund_id as number, percent: r.percent as number })),
  );
  for (const s of splits) {
    await appendLedger(tx, {
      ts: p.ts,
      kind: "allocation",
      amount: s.amount,
      source_id: p.source_id,
      fund_id: s.fund_id,
      parent_id: incomeId,
      description: `Avto-taqsimot ${s.percent}%`,
      created_by: p.created_by,
    });
  }
  return { incomeId, splits };
}

export function splitAmount(amount: number, rules: { fund_id: number; percent: number }[]) {
  if (rules.length === 0) return [];
  const total = rules.reduce((s, r) => s + r.percent, 0);
  const out = rules.map((r) => ({
    fund_id: r.fund_id,
    percent: r.percent,
    amount: Math.floor((amount * r.percent) / total),
  }));
  const rest = amount - out.reduce((s, o) => s + o.amount, 0);
  out[0].amount += rest;
  return out.filter((o) => o.amount > 0);
}

export interface VerifyResult {
  ok: boolean;
  checked: number;
  brokenAt: number | null;
  reason: string | null;
  ms: number;
}

/** Walk the whole chain and recompute every hash. */
export async function verifyLedger(): Promise<VerifyResult> {
  const t0 = Date.now();
  const rows = await sql<(HashableRow & { prev_hash: string; hash: string })[]>`
    SELECT id, ts, kind, amount, source_id, fund_id, to_fund_id, parent_id, counterparty_enc,
      description, category, created_by, prev_hash, hash
    FROM ledger ORDER BY id`;
  let prev = GENESIS_HASH;
  for (const r of rows) {
    if (r.prev_hash !== prev) {
      return { ok: false, checked: rows.length, brokenAt: num(r.id), reason: "chain_link", ms: Date.now() - t0 };
    }
    const expected = computeHash(prev, r);
    if (expected !== r.hash) {
      return { ok: false, checked: rows.length, brokenAt: num(r.id), reason: "content_changed", ms: Date.now() - t0 };
    }
    prev = r.hash;
  }
  return { ok: true, checked: rows.length, brokenAt: null, reason: null, ms: Date.now() - t0 };
}
