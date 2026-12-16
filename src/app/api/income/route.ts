import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser, clientIp } from "@/lib/auth";
import { sql, num } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { addIncome } from "@/lib/services";
import { monthPeriod } from "@/lib/finance";

export const GET = handle(async (req: Request) => {
  await requireUser(["director", "accountant"]);
  const period = monthPeriod(new URL(req.url).searchParams.get("month"));
  const rows = await sql`
    SELECT l.id, l.ts, l.amount, l.source_id, s.name AS source_name, s.color, l.counterparty_enc, l.description,
      (SELECT json_agg(json_build_object('fund', f.name, 'amount', a.amount, 'color', f.color) ORDER BY a.amount DESC)
         FROM ledger a JOIN funds f ON f.id=a.fund_id WHERE a.parent_id = l.id) AS splits
    FROM ledger l JOIN sources s ON s.id=l.source_id
    WHERE l.kind='income' AND l.ts >= ${period.from} AND l.ts < ${period.to}
    ORDER BY l.ts DESC, l.id DESC`;
  return rows.map((r) => ({
    id: num(r.id), ts: new Date(r.ts).toISOString(), amount: num(r.amount), source_id: r.source_id, source_name: r.source_name,
    color: r.color, counterparty: decrypt(r.counterparty_enc), description: r.description, splits: r.splits ?? [],
  }));
});

const Body = z.object({
  source_id: z.number().int().positive(),
  amount: z.number().int().positive().max(100_000_000_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  counterparty: z.string().max(200).default(""),
  description: z.string().max(500).default(""),
});

export const POST = handle(async (req: Request) => {
  const u = await requireUser(["director", "accountant"]);
  return addIncome(u, Body.parse(await req.json()), await clientIp());
});
