import { handle } from "@/lib/api";
import { requireUser, fundScope } from "@/lib/auth";
import { sql, num } from "@/lib/db";
import { getFunds, getSourcesReport, getSankey, monthPeriod, monthlyTrend } from "@/lib/finance";

export const GET = handle(async (req: Request) => {
  const u = await requireUser();
  const scope = fundScope(u);
  const period = monthPeriod(new URL(req.url).searchParams.get("month"));
  const funds = await getFunds(period, scope);
  const [inc] = await sql`SELECT COALESCE(SUM(amount),0) AS s FROM ledger WHERE kind='income' AND ts >= ${period.from} AND ts < ${period.to}`;
  const [pending] = await sql`SELECT COUNT(*)::int AS n, COALESCE(SUM(amount),0) AS s FROM expense_requests WHERE status='pending'
    AND ${scope ? sql`fund_id = ${scope}` : sql`TRUE`}`;
  return {
    month: period.label,
    kpi: {
      income: scope ? funds.reduce((s, f) => s + f.allocated_period, 0) : num(inc.s),
      spent: funds.reduce((s, f) => s + f.spent_period, 0),
      balance: funds.reduce((s, f) => s + f.balance, 0),
      pending: pending.n,
      pending_sum: num(pending.s),
    },
    funds,
    sources: scope ? [] : await getSourcesReport(period),
    sankey: await getSankey(period, scope),
    trend: await monthlyTrend(6, scope),
  };
});
