import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser, HttpError, clientIp } from "@/lib/auth";
import { sql } from "@/lib/db";
import { audit } from "@/lib/audit";

export const GET = handle(async () => {
  await requireUser(["director", "accountant"]);
  const rules = await sql`SELECT source_id, fund_id, percent::float AS percent FROM allocation_rules ORDER BY source_id, percent DESC`;
  return rules;
});

const Body = z.object({
  source_id: z.number().int(),
  rules: z.array(z.object({ fund_id: z.number().int(), percent: z.number().min(0).max(100) })).max(30),
});

// Only the director can change how money is split (and it is audited)
export const PUT = handle(async (req: Request) => {
  const u = await requireUser(["director"]);
  const b = Body.parse(await req.json());
  const active = b.rules.filter((r) => r.percent > 0);
  const total = Math.round(active.reduce((s, r) => s + r.percent, 0) * 100) / 100;
  if (total !== 100) throw new HttpError(400, `Jami 100% bo'lishi kerak (hozir ${total}%)`);
  await sql.begin(async (tx) => {
    await tx`DELETE FROM allocation_rules WHERE source_id = ${b.source_id}`;
    for (const r of active) await tx`INSERT INTO allocation_rules (source_id, fund_id, percent) VALUES (${b.source_id}, ${r.fund_id}, ${r.percent})`;
  });
  await audit(u.id, "rules.update", b, await clientIp());
  return { ok: true };
});
