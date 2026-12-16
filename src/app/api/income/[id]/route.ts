import { handle } from "@/lib/api";
import { requireUser, HttpError } from "@/lib/auth";
import { sql, num } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { computeHash } from "@/lib/ledger";
import { getFunds, monthPeriod } from "@/lib/finance";

/** Everything about one income payment: where it came from, how it was split, what those budgets did next. */
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser(["director", "accountant"]);
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) throw new HttpError(400, "Bad id");
  const [r] = await sql`SELECT l.*, s.name AS source_name, s.color AS source_color, s.description AS source_desc, u.full_name_enc AS creator_enc
    FROM ledger l JOIN sources s ON s.id = l.source_id LEFT JOIN users u ON u.id = l.created_by
    WHERE l.id = ${id} AND l.kind = 'income'`;
  if (!r) throw new HttpError(404, "Daromad topilmadi");

  const ts = new Date(r.ts);
  const period = monthPeriod(ts.toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" }).slice(0, 7));
  const [src] = await sql`SELECT COALESCE(SUM(amount),0)::bigint AS month_total, COUNT(*)::int AS month_count,
      (SELECT COALESCE(SUM(amount),0)::bigint FROM ledger WHERE kind='income' AND ts >= ${period.from} AND ts < ${period.to}) AS org_month_total
    FROM ledger WHERE kind='income' AND source_id = ${r.source_id} AND ts >= ${period.from} AND ts < ${period.to}`;

  const allocs = await sql`SELECT a.id, a.amount, a.description, f.id AS fund_id, f.name, f.color
    FROM ledger a JOIN funds f ON f.id = a.fund_id WHERE a.parent_id = ${id} ORDER BY a.amount DESC`;
  const fundsNow = await getFunds(monthPeriod());
  const splits = await Promise.all(
    allocs.map(async (a) => {
      const next = await sql`SELECT id, ts, amount, description, counterparty_enc FROM ledger
        WHERE kind='expense' AND fund_id = ${a.fund_id} AND ts >= ${ts} ORDER BY ts, id LIMIT 3`;
      const f = fundsNow.find((x) => x.id === a.fund_id);
      return {
        ledger_id: num(a.id),
        fund_id: a.fund_id as number,
        fund: a.name as string,
        color: a.color as string,
        amount: num(a.amount),
        rule: a.description as string,
        fund_balance_now: f?.balance ?? 0,
        fund_status: f?.status ?? "ok",
        next_expenses: next.map((e) => ({ id: num(e.id), ts: new Date(e.ts).toISOString(), amount: num(e.amount), description: e.description as string, counterparty: decrypt(e.counterparty_enc) })),
      };
    }),
  );

  const hashOk = computeHash(r.prev_hash, r as never) === r.hash;
  return {
    id,
    ts: ts.toISOString(),
    amount: num(r.amount),
    source: { id: r.source_id as number, name: r.source_name as string, color: r.source_color as string, description: r.source_desc as string },
    counterparty: decrypt(r.counterparty_enc),
    description: r.description as string,
    creator: r.creator_enc ? decrypt(r.creator_enc) : "Bank ko'chirmasi / tizim",
    source_month_total: num(src.month_total),
    source_month_count: src.month_count as number,
    org_month_total: num(src.org_month_total),
    splits,
    integrity: { hash: r.hash as string, prev_hash: r.prev_hash as string, ok: hashOk },
  };
});
