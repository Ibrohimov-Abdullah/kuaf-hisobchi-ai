import "server-only";
import { sql, num } from "./db";
import { decrypt } from "./crypto";

export const TZ = "Asia/Tashkent";

export interface Period {
  from: Date;
  to: Date;
  label: string;
}

/** Month period in Tashkent time. ym = "2026-12" (default: current month). */
export function monthPeriod(ym?: string | null): Period {
  const now = new Date();
  const [y, m] = ym && /^\d{4}-\d{2}$/.test(ym)
    ? ym.split("-").map(Number)
    : [Number(now.toLocaleString("en-CA", { timeZone: TZ, year: "numeric" })), Number(now.toLocaleString("en-CA", { timeZone: TZ, month: "2-digit" }))];
  // Tashkent is UTC+5 all year (no DST)
  const from = new Date(Date.UTC(y, m - 1, 1, -5));
  const to = new Date(Date.UTC(y, m, 1, -5));
  return { from, to, label: `${y}-${String(m).padStart(2, "0")}` };
}

export interface FundRow {
  id: number;
  name: string;
  color: string;
  monthly_plan: number;
  min_reserve_pct: number;
  allocated_total: number;
  spent_total: number;
  balance: number;
  allocated_period: number;
  spent_period: number;
  usage_pct: number; // spent_period / monthly_plan
  status: "ok" | "warn" | "over";
}

export async function getFunds(period: Period, onlyFund: number | null = null): Promise<FundRow[]> {
  const rows = await sql`
    SELECT f.id, f.name, f.color, f.monthly_plan, f.min_reserve_pct,
      COALESCE(SUM(l.amount) FILTER (WHERE (l.kind='allocation' AND l.fund_id=f.id) OR (l.kind='transfer' AND l.to_fund_id=f.id)),0) AS allocated_total,
      COALESCE(SUM(l.amount) FILTER (WHERE (l.kind='expense' AND l.fund_id=f.id) OR (l.kind='transfer' AND l.fund_id=f.id)),0) AS spent_total,
      COALESCE(SUM(l.amount) FILTER (WHERE l.kind='allocation' AND l.fund_id=f.id AND l.ts >= ${period.from} AND l.ts < ${period.to}),0) AS allocated_period,
      COALESCE(SUM(l.amount) FILTER (WHERE l.kind='expense' AND l.fund_id=f.id AND l.ts >= ${period.from} AND l.ts < ${period.to}),0) AS spent_period
    FROM funds f
    LEFT JOIN ledger l ON (l.fund_id = f.id OR l.to_fund_id = f.id)
    WHERE ${onlyFund === null ? sql`TRUE` : sql`f.id = ${onlyFund}`}
    GROUP BY f.id ORDER BY f.id`;
  return rows.map((r) => {
    const plan = num(r.monthly_plan);
    const spentP = num(r.spent_period);
    const usage = plan > 0 ? Math.round((spentP / plan) * 1000) / 10 : 0;
    const balance = num(r.allocated_total) - num(r.spent_total);
    return {
      id: r.id,
      name: r.name,
      color: r.color,
      monthly_plan: plan,
      min_reserve_pct: r.min_reserve_pct,
      allocated_total: num(r.allocated_total),
      spent_total: num(r.spent_total),
      balance,
      allocated_period: num(r.allocated_period),
      spent_period: spentP,
      usage_pct: usage,
      status: usage > 100 || balance < 0 ? "over" : usage >= 85 ? "warn" : "ok",
    };
  });
}

/** Share of each income source inside a fund (based on allocations up to a moment). */
export async function fundComposition(fundId: number, before?: Date) {
  const rows = await sql`
    SELECT s.id AS source_id, s.name, s.color, SUM(l.amount) AS amount
    FROM ledger l JOIN sources s ON s.id = l.source_id
    WHERE l.kind='allocation' AND l.fund_id=${fundId}
      AND ${before ? sql`l.ts <= ${before}` : sql`TRUE`}
    GROUP BY s.id ORDER BY amount DESC`;
  const total = rows.reduce((s, r) => s + num(r.amount), 0);
  return rows.map((r) => ({
    source_id: r.source_id as number,
    name: r.name as string,
    color: r.color as string,
    amount: num(r.amount),
    share: total > 0 ? num(r.amount) / total : 0,
  }));
}

export async function getSourcesReport(period: Period) {
  const sources = await sql`
    SELECT s.id, s.name, s.color,
      COALESCE(SUM(l.amount) FILTER (WHERE l.kind='income' AND l.ts >= ${period.from} AND l.ts < ${period.to}),0) AS income_period,
      COALESCE(SUM(l.amount) FILTER (WHERE l.kind='income'),0) AS income_total
    FROM sources s LEFT JOIN ledger l ON l.source_id = s.id
    GROUP BY s.id ORDER BY income_period DESC, s.id`;

  // Attribute every expense to sources using its fund's composition (proportional fund accounting)
  const funds = await sql`SELECT id FROM funds`;
  const spentBySource = new Map<number, number>();
  const spentPeriodBySource = new Map<number, number>();
  for (const f of funds) {
    const comp = await fundComposition(f.id);
    const [e] = await sql`SELECT
        COALESCE(SUM(amount),0) AS total,
        COALESCE(SUM(amount) FILTER (WHERE ts >= ${period.from} AND ts < ${period.to}),0) AS period
      FROM ledger WHERE kind='expense' AND fund_id=${f.id}`;
    for (const c of comp) {
      spentBySource.set(c.source_id, (spentBySource.get(c.source_id) ?? 0) + num(e.total) * c.share);
      spentPeriodBySource.set(c.source_id, (spentPeriodBySource.get(c.source_id) ?? 0) + num(e.period) * c.share);
    }
  }
  return sources.map((s) => {
    const spent = Math.round(spentBySource.get(s.id) ?? 0);
    return {
      id: s.id as number,
      name: s.name as string,
      color: s.color as string,
      income_period: num(s.income_period),
      income_total: num(s.income_total),
      spent_total: spent,
      spent_period: Math.round(spentPeriodBySource.get(s.id) ?? 0),
      remaining: num(s.income_total) - spent,
    };
  });
}

/** Sankey: sources -> funds -> expense categories + remaining */
export async function getSankey(period: Period, onlyFund: number | null = null) {
  const alloc = await sql`
    SELECT l.source_id, s.name AS source_name, s.color AS source_color, l.fund_id, f.name AS fund_name, f.color AS fund_color,
      SUM(l.amount) AS amount
    FROM ledger l JOIN sources s ON s.id=l.source_id JOIN funds f ON f.id=l.fund_id
    WHERE l.kind='allocation' AND l.ts >= ${period.from} AND l.ts < ${period.to}
      AND ${onlyFund === null ? sql`TRUE` : sql`l.fund_id = ${onlyFund}`}
    GROUP BY 1,2,3,4,5,6`;
  const exp = await sql`
    SELECT l.fund_id, COALESCE(NULLIF(l.category,''),'Boshqa') AS category, SUM(l.amount) AS amount
    FROM ledger l
    WHERE l.kind='expense' AND l.ts >= ${period.from} AND l.ts < ${period.to}
      AND ${onlyFund === null ? sql`TRUE` : sql`l.fund_id = ${onlyFund}`}
    GROUP BY 1,2`;

  const nodes: { name: string; color: string; kind: "source" | "fund" | "category" | "rest" }[] = [];
  const idx = new Map<string, number>();
  const node = (key: string, name: string, color: string, kind: (typeof nodes)[number]["kind"]) => {
    if (!idx.has(key)) {
      idx.set(key, nodes.length);
      nodes.push({ name, color, kind });
    }
    return idx.get(key)!;
  };
  const links: { source: number; target: number; value: number }[] = [];
  const fundIn = new Map<number, number>();
  for (const a of alloc) {
    const s = node(`s${a.source_id}`, a.source_name, a.source_color, "source");
    const f = node(`f${a.fund_id}`, a.fund_name, a.fund_color, "fund");
    links.push({ source: s, target: f, value: num(a.amount) });
    fundIn.set(a.fund_id, (fundIn.get(a.fund_id) ?? 0) + num(a.amount));
  }
  // Keep the diagram readable: top 6 categories, the rest grouped as "Boshqa xarajatlar"
  const catTotals = new Map<string, number>();
  for (const e of exp) catTotals.set(e.category, (catTotals.get(e.category) ?? 0) + num(e.amount));
  const topCats = new Set([...catTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c]) => c));
  const grouped = new Map<string, { fund_id: number; category: string; amount: number }>();
  for (const e of exp) {
    const cat = topCats.has(e.category) ? e.category : "Boshqa xarajatlar";
    const k = `${e.fund_id}|${cat}`;
    const g = grouped.get(k) ?? { fund_id: e.fund_id, category: cat, amount: 0 };
    g.amount += num(e.amount);
    grouped.set(k, g);
  }
  const CAT_COLORS = ["#64748b", "#78716c", "#6b7280", "#71717a", "#737373", "#57534e", "#94a3b8"];
  const fundOut = new Map<number, number>();
  for (const e of grouped.values()) {
    if (!idx.has(`f${e.fund_id}`)) continue; // fund got no money this period
    const c = node(`c${e.category}`, e.category, CAT_COLORS[[...topCats].indexOf(e.category) + 1] ?? "#94a3b8", "category");
    // a fund can't show more outflow than inflow in a sankey; cap it, remainder came from earlier balance
    const room = (fundIn.get(e.fund_id) ?? 0) - (fundOut.get(e.fund_id) ?? 0);
    const v = Math.min(num(e.amount), room);
    if (v <= 0) continue;
    links.push({ source: idx.get(`f${e.fund_id}`)!, target: c, value: v });
    fundOut.set(e.fund_id, (fundOut.get(e.fund_id) ?? 0) + v);
  }
  for (const [fid, inn] of fundIn) {
    const rest = inn - (fundOut.get(fid) ?? 0);
    if (rest > 0) {
      const r = node("rest", "Qoldiq", "#10b981", "rest");
      links.push({ source: idx.get(`f${fid}`)!, target: r, value: rest });
    }
  }
  return { nodes, links };
}

export interface ExpenseRow {
  id: number;
  ts: string;
  amount: number;
  fund_id: number;
  fund_name: string;
  counterparty: string;
  description: string;
  category: string;
}

export async function listExpenses(opts: { fundId?: number | null; period?: Period; limit?: number; search?: string }) {
  const rows = await sql`
    SELECT l.id, l.ts, l.amount, l.fund_id, f.name AS fund_name, l.counterparty_enc, l.description, l.category
    FROM ledger l JOIN funds f ON f.id = l.fund_id
    WHERE l.kind='expense'
      AND ${opts.fundId ? sql`l.fund_id = ${opts.fundId}` : sql`TRUE`}
      AND ${opts.period ? sql`l.ts >= ${opts.period.from} AND l.ts < ${opts.period.to}` : sql`TRUE`}
    ORDER BY l.ts DESC, l.id DESC
    LIMIT ${opts.limit ?? 200}`;
  let out: ExpenseRow[] = rows.map((r) => ({
    id: num(r.id),
    ts: new Date(r.ts).toISOString(),
    amount: num(r.amount),
    fund_id: r.fund_id,
    fund_name: r.fund_name,
    counterparty: decrypt(r.counterparty_enc),
    description: r.description,
    category: r.category,
  }));
  if (opts.search) {
    const q = opts.search.toLowerCase();
    out = out.filter((e) => `${e.counterparty} ${e.description} ${e.category} ${e.fund_name}`.toLowerCase().includes(q));
  }
  return out;
}

/** "Which money paid for this?" — the core question of the task. */
export async function traceExpense(ledgerId: number) {
  const [e] = await sql`
    SELECT l.id, l.ts, l.amount, l.fund_id, f.name AS fund_name, l.counterparty_enc, l.description, l.category,
      l.hash, r.id AS request_id, r.requested_by, r.decided_by, r.decided_at,
      u1.full_name_enc AS requested_name, u2.full_name_enc AS decided_name
    FROM ledger l JOIN funds f ON f.id=l.fund_id
    LEFT JOIN expense_requests r ON r.ledger_id = l.id
    LEFT JOIN users u1 ON u1.id = r.requested_by
    LEFT JOIN users u2 ON u2.id = r.decided_by
    WHERE l.id=${ledgerId} AND l.kind='expense'`;
  if (!e) return null;
  const comp = await fundComposition(e.fund_id, new Date(e.ts));
  const amount = num(e.amount);
  const [bal] = await sql`
    SELECT
      COALESCE(SUM(amount) FILTER (WHERE kind='allocation' OR (kind='transfer' AND to_fund_id=${e.fund_id})),0)
      - COALESCE(SUM(amount) FILTER (WHERE kind='expense' OR (kind='transfer' AND fund_id=${e.fund_id})),0) AS after
    FROM ledger WHERE (fund_id=${e.fund_id} OR to_fund_id=${e.fund_id}) AND id <= ${ledgerId}`;
  const after = num(bal.after);
  let assigned = 0;
  const bySource = comp.map((c, i) => {
    const part = i === comp.length - 1 ? amount - assigned : Math.round(amount * c.share);
    assigned += part;
    return { ...c, part };
  });
  return {
    id: num(e.id),
    ts: new Date(e.ts).toISOString(),
    amount,
    fund_id: e.fund_id as number,
    fund_name: e.fund_name as string,
    counterparty: decrypt(e.counterparty_enc),
    description: e.description as string,
    category: e.category as string,
    hash: e.hash as string,
    requested_by: e.requested_name ? decrypt(e.requested_name) : null,
    approved_by: e.decided_name ? decrypt(e.decided_name) : null,
    approved_at: e.decided_at ? new Date(e.decided_at).toISOString() : null,
    balance_before: after + amount,
    balance_after: after,
    by_source: bySource,
  };
}

/** Average daily spend over the last 60 days for a fund. */
export async function burnRate(fundId: number) {
  const [r] = await sql`SELECT COALESCE(SUM(amount),0) AS s FROM ledger
    WHERE kind='expense' AND fund_id=${fundId} AND ts >= now() - interval '60 days'`;
  return num(r.s) / 60;
}

/** What-if: what happens if we spend `amount` from `fundId`? Deterministic, no AI. */
export async function simulateSpend(fundId: number, amount: number) {
  const period = monthPeriod();
  const [f] = await getFunds(period, fundId);
  if (!f) return null;
  const comp = await fundComposition(fundId);
  const after = f.balance - amount;
  const usageAfter = f.monthly_plan > 0 ? Math.round(((f.spent_period + amount) / f.monthly_plan) * 1000) / 10 : 0;
  const reserveFloor = Math.round((f.monthly_plan * f.min_reserve_pct) / 100);
  const burn = await burnRate(fundId);
  const warnings: string[] = [];
  if (after < 0) warnings.push("insufficient_balance");
  if (usageAfter > 100) warnings.push("over_monthly_plan");
  if (after >= 0 && after < reserveFloor) warnings.push("below_reserve");
  return {
    fund: { id: f.id, name: f.name },
    amount,
    balance_before: f.balance,
    balance_after: after,
    monthly_plan: f.monthly_plan,
    spent_this_month: f.spent_period,
    usage_after_pct: usageAfter,
    reserve_floor: reserveFloor,
    runway_days_after: burn > 0 ? Math.max(0, Math.floor(after / burn)) : null,
    funded_by: comp.map((c) => ({ source: c.name, share_pct: Math.round(c.share * 1000) / 10, part: Math.round(amount * c.share) })),
    possible: after >= 0,
    warnings,
  };
}

/** Rule-based anomaly checks for a new expense (fast + explainable). */
export async function checkAnomalies(p: { fund_id: number; amount: number; counterparty: string; excludeRequestId?: number }) {
  const flags: { code: string; level: "info" | "warn" | "danger"; data: Record<string, number | string> }[] = [];
  const [avg] = await sql`SELECT COALESCE(AVG(amount),0) AS a, COUNT(*) AS n FROM ledger WHERE kind='expense' AND fund_id=${p.fund_id}`;
  const a = num(avg.a);
  if (num(avg.n) >= 3 && p.amount > a * 3) {
    flags.push({ code: "unusually_large", level: "warn", data: { times: Math.round((p.amount / a) * 10) / 10, avg: Math.round(a) } });
  }
  if (p.counterparty) {
    const recent = await sql`SELECT counterparty_enc, amount, ts FROM ledger
      WHERE kind='expense' AND amount=${p.amount} AND ts >= now() - interval '14 days'`;
    const dup = recent.find((r) => decrypt(r.counterparty_enc).toLowerCase() === p.counterparty.toLowerCase());
    if (dup) flags.push({ code: "possible_duplicate", level: "danger", data: { date: new Date(dup.ts).toISOString().slice(0, 10) } });
    const pend = await sql`SELECT id, counterparty_enc FROM expense_requests
      WHERE status='pending' AND amount=${p.amount} AND id <> ${p.excludeRequestId ?? 0}`;
    if (pend.some((r) => decrypt(r.counterparty_enc).toLowerCase() === p.counterparty.toLowerCase())) {
      flags.push({ code: "duplicate_pending", level: "danger", data: {} });
    }
  }
  const sim = await simulateSpend(p.fund_id, p.amount);
  if (sim) {
    if (sim.warnings.includes("insufficient_balance")) flags.push({ code: "insufficient_balance", level: "danger", data: { balance: sim.balance_before } });
    if (sim.warnings.includes("over_monthly_plan")) flags.push({ code: "over_monthly_plan", level: "warn", data: { usage: sim.usage_after_pct } });
    if (sim.warnings.includes("below_reserve")) flags.push({ code: "below_reserve", level: "warn", data: { floor: sim.reserve_floor } });
    if (sim.runway_days_after !== null && sim.runway_days_after < 14 && sim.balance_after >= 0) {
      flags.push({ code: "short_runway", level: "info", data: { days: sim.runway_days_after } });
    }
  }
  return flags;
}

/** Monthly totals for the last N months (for trend charts and AI). */
export async function monthlyTrend(months = 6, onlyFund: number | null = null) {
  const rows = await sql`
    SELECT to_char(date_trunc('month', ts AT TIME ZONE ${TZ}), 'YYYY-MM') AS ym,
      COALESCE(SUM(amount) FILTER (WHERE kind='income'),0) AS income,
      COALESCE(SUM(amount) FILTER (WHERE kind='expense'),0) AS expense
    FROM ledger
    WHERE ts >= date_trunc('month', now()) - (${months - 1} || ' months')::interval
      AND ${onlyFund === null ? sql`TRUE` : sql`fund_id = ${onlyFund}`}
    GROUP BY 1 ORDER BY 1`;
  return rows.map((r) => ({ ym: r.ym as string, income: num(r.income), expense: num(r.expense) }));
}
