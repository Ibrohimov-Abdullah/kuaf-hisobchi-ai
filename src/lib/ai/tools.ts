import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { sql } from "../db";
import type { SessionUser } from "../auth";
import {
  getFunds, getSourcesReport, monthPeriod, fundComposition, listExpenses, traceExpense,
  simulateSpend, monthlyTrend,
} from "../finance";
import { listRequests } from "../services";
import { proposeRequest, proposeIncome, proposeDecision, proposePlan, type ActionCard } from "./actions";
import { toCyrillic } from "../translit";

/**
 * Tools the AI may call. Every one is filtered by the user's role: a department head's AI can
 * only ever see that head's own budget.
 * Read tools return data. "propose_*" tools change NOTHING: they prepare a proposal that the user
 * must confirm with a button (see actions.ts). The AI itself can never write to the books.
 */
const nullableStr = { type: ["string", "null"] };
const monthProp = { type: ["string", "null"], description: "Month as YYYY-MM (Tashkent). null = current month." };

export const TOOLS: Anthropic.Beta.Messages.BetaTool[] = [
  {
    name: "get_overview",
    description: "Organisation-wide numbers for a month: income, spending, every budget's plan/spent/balance/status. Start here for general questions.",
    input_schema: { type: "object", properties: { month: monthProp }, required: ["month"], additionalProperties: false },
    strict: true,
  },
  {
    name: "get_sources",
    description: "Income sources report: income per source (month and all-time), how much of each source's money has been spent (attributed through budgets) and what remains.",
    input_schema: { type: "object", properties: { month: monthProp }, required: ["month"], additionalProperties: false },
    strict: true,
  },
  {
    name: "get_fund",
    description: "Details of one budget (fund): balance, month plan vs spent, which income sources it is made of, and its latest expenses.",
    input_schema: {
      type: "object",
      properties: { fund: { type: "string", description: "Budget name (e.g. 'Tadbirlar') or id" }, month: monthProp },
      required: ["fund", "month"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "search_expenses",
    description: "Find approved expenses. Filter by text (counterparty/description/category), budget and month. Returns expense ids usable with trace_expense.",
    input_schema: {
      type: "object",
      properties: {
        query: { ...nullableStr, description: "Text to search, or null" },
        fund: { ...nullableStr, description: "Budget name or null for all" },
        month: monthProp,
        limit: { type: ["integer", "null"], description: "Max rows (default 20)" },
      },
      required: ["query", "fund", "month", "limit"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "trace_expense",
    description: "THE KEY QUESTION: for one expense, which budget paid it, which income sources financed it (amount per source), balance before/after, who requested and approved it.",
    input_schema: { type: "object", properties: { expense_id: { type: "integer" } }, required: ["expense_id"], additionalProperties: false },
    strict: true,
  },
  {
    name: "simulate_spend",
    description: "What-if: spending an amount from a budget. Returns balance after, monthly plan usage, reserve floor, runway days, funding sources and warnings. Changes nothing.",
    input_schema: {
      type: "object",
      properties: { fund: { type: "string" }, amount: { type: "integer", description: "Amount in so'm" } },
      required: ["fund", "amount"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "list_requests",
    description: "Expense requests with their anomaly flags. status: pending | approved | rejected | all.",
    input_schema: {
      type: "object",
      properties: { status: { type: "string", enum: ["pending", "approved", "rejected", "all"] } },
      required: ["status"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "monthly_trend",
    description: "Income and expense totals per month for the last N months (default 6).",
    input_schema: { type: "object", properties: { months: { type: ["integer", "null"] } }, required: ["months"], additionalProperties: false },
    strict: true,
  },
  // ---- Action tools: prepare a proposal card; a person must press "Confirm" ----
  {
    name: "propose_expense_request",
    description: "Prepare a NEW expense request (xarajat so'rovi) for the user to confirm. Does not execute anything: the user sees a confirmation card. Use when the user asks to create/add/record an expense or payment request. Ask for the amount and budget if they are missing.",
    input_schema: {
      type: "object",
      properties: {
        fund: { type: "string", description: "Budget name or id" },
        amount: { type: "integer", description: "Amount in so'm (e.g. 5 mln = 5000000)" },
        counterparty: { ...nullableStr, description: "Who is paid (company/person), or null" },
        description: { type: "string", description: "Short purpose of the expense" },
        category: { ...nullableStr, description: "Expense category, or null" },
      },
      required: ["fund", "amount", "counterparty", "description", "category"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "propose_income",
    description: "Prepare recording an INCOME payment (daromad) for the user to confirm. It will be auto-split into budgets by the allocation rules. Director/accountant only. Does not execute anything.",
    input_schema: {
      type: "object",
      properties: {
        source: { type: "string", description: "Income source name or id" },
        amount: { type: "integer", description: "Amount in so'm" },
        date: { ...nullableStr, description: "YYYY-MM-DD, or null for today" },
        counterparty: { ...nullableStr, description: "Payer, or null" },
        description: { ...nullableStr, description: "Note, or null" },
      },
      required: ["source", "amount", "date", "counterparty", "description"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "propose_request_decision",
    description: "Prepare approving or rejecting a pending expense request, for the director to confirm. Director only. Check the request's flags with list_requests first and mention risks.",
    input_schema: {
      type: "object",
      properties: { request_id: { type: "integer" }, decision: { type: "string", enum: ["approve", "reject"] } },
      required: ["request_id", "decision"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "propose_budget_plan",
    description: "Prepare changing a budget's monthly plan (spending limit), for the director to confirm. Director only.",
    input_schema: {
      type: "object",
      properties: { fund: { type: "string" }, monthly_plan: { type: "integer", description: "New monthly plan in so'm" } },
      required: ["fund", "monthly_plan"],
      additionalProperties: false,
    },
    strict: true,
  },
];

class ToolError extends Error {}

const norm = (s: string) => s.trim().toLowerCase().replace(/[ʻʼ‘’`]/g, "'");

async function resolveSource(ref: string) {
  const rows = await sql`SELECT id, name FROM sources ORDER BY id`;
  const r = norm(ref);
  const s =
    rows.find((x) => String(x.id) === r) ??
    rows.find((x) => norm(x.name) === r || norm(toCyrillic(x.name)) === r) ??
    rows.find((x) => norm(x.name).includes(r) || r.includes(norm(x.name)) || norm(toCyrillic(x.name)).includes(r));
  if (!s) throw new ToolError(`Income source '${ref}' not found. Sources: ${rows.map((x) => x.name).join(", ")}`);
  return { id: s.id as number, name: s.name as string };
}

async function resolveFund(u: SessionUser, ref: string) {
  const funds = await sql`SELECT id, name FROM funds ORDER BY id`;
  const r = norm(ref);
  const f =
    funds.find((x) => String(x.id) === r) ??
    funds.find((x) => norm(x.name) === r || norm(toCyrillic(x.name)) === r) ??
    funds.find((x) => norm(x.name).includes(r) || r.includes(norm(x.name)) || norm(toCyrillic(x.name)).includes(r));
  if (!f) throw new ToolError(`Budget '${ref}' not found. Budgets: ${funds.map((x) => x.name).join(", ")}`);
  if (u.role === "head" && f.id !== u.fund_id) throw new ToolError("Access denied: this user may only view their own budget.");
  return f.id as number;
}

const PROPOSED = "Shown to the user as a confirmation card with a Confirm button. NOT executed yet — tell the user to check the card and press Confirm (Tasdiqlash).";

export async function runTool(u: SessionUser, name: string, input: Record<string, unknown>, ctx?: { actions: ActionCard[] }): Promise<unknown> {
  const scope = u.role === "head" ? u.fund_id : null;
  const period = monthPeriod((input.month as string) ?? null);
  try {
    switch (name) {
      case "get_overview": {
        const funds = await getFunds(period, scope);
        const [inc] = scope
          ? [{ income: null }]
          : await sql`SELECT COALESCE(SUM(amount),0)::bigint AS income FROM ledger WHERE kind='income' AND ts >= ${period.from} AND ts < ${period.to}`;
        return {
          month: period.label,
          income_month: inc.income === null ? "hidden for this role" : Number(inc.income),
          spent_month: funds.reduce((s, f) => s + f.spent_period, 0),
          total_balance: funds.reduce((s, f) => s + f.balance, 0),
          budgets: funds.map((f) => ({
            id: f.id, name: f.name, monthly_plan: f.monthly_plan, spent_this_month: f.spent_period,
            plan_usage_pct: f.usage_pct, balance: f.balance, status: f.status,
          })),
        };
      }
      case "get_sources": {
        if (scope) throw new ToolError("Access denied: department heads can't see organisation income.");
        return { month: period.label, sources: await getSourcesReport(period) };
      }
      case "get_fund": {
        const id = await resolveFund(u, String(input.fund));
        const [f] = await getFunds(period, id);
        return {
          ...f,
          month: period.label,
          made_of_sources: (await fundComposition(id)).map((c) => ({ source: c.name, share_pct: Math.round(c.share * 1000) / 10, amount: c.amount })),
          latest_expenses: (await listExpenses({ fundId: id, limit: 10 })).map((e) => ({ id: e.id, date: e.ts.slice(0, 10), amount: e.amount, counterparty: e.counterparty, description: e.description, category: e.category })),
        };
      }
      case "search_expenses": {
        const fundId = input.fund ? await resolveFund(u, String(input.fund)) : scope;
        const rows = await listExpenses({
          fundId,
          period: input.month ? period : undefined,
          search: (input.query as string) || undefined,
          limit: 500,
        });
        const limit = Math.min(Number(input.limit) || 20, 50);
        return {
          count: rows.length,
          total_amount: rows.reduce((s, e) => s + e.amount, 0),
          expenses: rows.slice(0, limit).map((e) => ({ id: e.id, date: e.ts.slice(0, 10), amount: e.amount, budget: e.fund_name, counterparty: e.counterparty, description: e.description, category: e.category })),
        };
      }
      case "trace_expense": {
        const tr = await traceExpense(Number(input.expense_id));
        if (!tr) throw new ToolError("Expense not found");
        if (scope && tr.fund_id !== scope) throw new ToolError("Access denied");
        return { ...tr, hash: tr.hash.slice(0, 16) + "…" };
      }
      case "simulate_spend": {
        const id = await resolveFund(u, String(input.fund));
        return await simulateSpend(id, Number(input.amount));
      }
      case "list_requests": {
        const st = input.status as string;
        const rows = await listRequests(u, st && st !== "all" ? st : undefined);
        return rows.slice(0, 30).map((r) => ({ id: r.id, status: r.status, budget: r.fund_name, amount: r.amount, counterparty: r.counterparty, description: r.description, requester: r.requester, flags: r.flags.map((f) => f.code), created: r.created_at.slice(0, 10) }));
      }
      case "propose_expense_request": {
        const id = await resolveFund(u, String(input.fund));
        const amount = Math.round(Number(input.amount));
        if (!(amount > 0)) throw new ToolError("Amount must be positive");
        const [f] = await sql`SELECT name FROM funds WHERE id = ${id}`;
        const card = await proposeRequest(u, {
          fund_id: id, fund_name: f.name, amount, counterparty: (input.counterparty as string) ?? "",
          description: String(input.description ?? ""), category: (input.category as string) ?? "",
        });
        ctx?.actions.push(card);
        return { status: "proposed", action: card.title, details: card.lines, warnings: card.warnings, note: PROPOSED };
      }
      case "propose_income": {
        if (scope) throw new ToolError("Access denied: only the director or accountant can record income.");
        const src = await resolveSource(String(input.source));
        const amount = Math.round(Number(input.amount));
        if (!(amount > 0)) throw new ToolError("Amount must be positive");
        const date = typeof input.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : null;
        const card = await proposeIncome(u, {
          source_id: src.id, source_name: src.name, amount, date,
          counterparty: (input.counterparty as string) ?? "", description: (input.description as string) ?? "",
        });
        ctx?.actions.push(card);
        return { status: "proposed", action: card.title, details: card.lines, note: PROPOSED };
      }
      case "propose_request_decision": {
        if (u.role !== "director") throw new ToolError("Access denied: only the director can approve or reject requests.");
        const card = await proposeDecision(u, { request_id: Number(input.request_id), approve: input.decision === "approve" });
        ctx?.actions.push(card);
        return { status: "proposed", action: card.title, details: card.lines, warnings: card.warnings, note: PROPOSED };
      }
      case "propose_budget_plan": {
        if (u.role !== "director") throw new ToolError("Access denied: only the director can change budget plans.");
        const id = await resolveFund(u, String(input.fund));
        const [f] = await sql`SELECT name FROM funds WHERE id = ${id}`;
        const card = await proposePlan(u, { fund_id: id, fund_name: f.name, monthly_plan: Math.max(0, Math.round(Number(input.monthly_plan))) });
        ctx?.actions.push(card);
        return { status: "proposed", action: card.title, details: card.lines, note: PROPOSED };
      }
      case "monthly_trend":
        return await monthlyTrend(Math.min(Number(input.months) || 6, 12), scope);
      default:
        throw new ToolError(`Unknown tool ${name}`);
    }
  } catch (e) {
    if (e instanceof ToolError) return { error: e.message };
    if (e instanceof Error && "status" in e && (e as { status: number }).status < 500) return { error: e.message };
    throw e;
  }
}
