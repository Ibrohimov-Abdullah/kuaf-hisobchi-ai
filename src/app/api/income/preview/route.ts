import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { splitAmount } from "@/lib/ledger";

export const GET = handle(async (req: Request) => {
  await requireUser(["director", "accountant"]);
  const q = new URL(req.url).searchParams;
  const sourceId = Number(q.get("source_id"));
  const amount = Math.max(0, Math.round(Number(q.get("amount")) || 0));
  const rules = await sql`SELECT r.fund_id, r.percent::float AS percent, f.name, f.color FROM allocation_rules r JOIN funds f ON f.id=r.fund_id
    WHERE r.source_id = ${sourceId} ORDER BY r.percent DESC, r.fund_id`;
  const splits = splitAmount(amount, rules.map((r) => ({ fund_id: r.fund_id, percent: r.percent })));
  return splits.map((s) => ({ ...s, name: rules.find((r) => r.fund_id === s.fund_id)?.name, color: rules.find((r) => r.fund_id === s.fund_id)?.color }));
});
