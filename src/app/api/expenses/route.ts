import { handle } from "@/lib/api";
import { requireUser, fundScope } from "@/lib/auth";
import { listExpenses, monthPeriod } from "@/lib/finance";

export const GET = handle(async (req: Request) => {
  const u = await requireUser();
  const q = new URL(req.url).searchParams;
  const scope = fundScope(u);
  const fund = q.get("fund") ? Number(q.get("fund")) : null;
  return listExpenses({
    fundId: scope ?? fund,
    period: q.get("month") ? monthPeriod(q.get("month")) : undefined,
    search: q.get("q") ?? undefined,
    limit: 300,
  });
});
