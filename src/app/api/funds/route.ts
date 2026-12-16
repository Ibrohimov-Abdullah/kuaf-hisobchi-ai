import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser, fundScope, clientIp } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getFunds, monthPeriod, fundComposition } from "@/lib/finance";
import { audit } from "@/lib/audit";

export const GET = handle(async (req: Request) => {
  const u = await requireUser();
  const period = monthPeriod(new URL(req.url).searchParams.get("month"));
  const funds = await getFunds(period, fundScope(u));
  return Promise.all(funds.map(async (f) => ({ ...f, composition: await fundComposition(f.id) })));
});

const Body = z.object({ id: z.number().int(), monthly_plan: z.number().int().min(0).max(100_000_000_000), min_reserve_pct: z.number().int().min(0).max(100) });

export const PUT = handle(async (req: Request) => {
  const u = await requireUser(["director"]);
  const b = Body.parse(await req.json());
  await sql`UPDATE funds SET monthly_plan = ${b.monthly_plan}, min_reserve_pct = ${b.min_reserve_pct} WHERE id = ${b.id}`;
  await audit(u.id, "fund.update", b, await clientIp());
  return { ok: true };
});
