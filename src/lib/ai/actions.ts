import "server-only";
import { sql, num } from "../db";
import { randomToken } from "../crypto";
import { audit } from "../audit";
import { HttpError, type SessionUser } from "../auth";
import { createExpenseRequest, decideRequest, addIncome } from "../services";
import { checkAnomalies, simulateSpend } from "../finance";
import { splitAmount } from "../ledger";
import { flagText, som, type Lang, isLang } from "../i18n";

/**
 * "Human in the loop" for the AI.
 * The AI never writes to the books. Its action tools only PREPARE a proposal, stored here.
 * The user sees a card with every detail and presses Confirm; only then the normal business
 * logic runs, with the user's own permissions, and the action is written to the audit log.
 * Proposals are one-time and expire after 30 minutes.
 */

export type ActionKind = "create_request" | "add_income" | "decide_request" | "set_plan";

export interface ActionCard {
  id: string;
  kind: ActionKind;
  title: string;
  lines: [string, string][];
  warnings: string[];
}

const TTL_MIN = 30;

const LBL: Record<string, Record<"uz" | "ru" | "en", string>> = {
  create_request: { uz: "Yangi xarajat so'rovi", ru: "Новая заявка на расход", en: "New expense request" },
  add_income: { uz: "Daromad kiritish", ru: "Внести доход", en: "Record income" },
  approve: { uz: "So'rovni tasdiqlash", ru: "Одобрить заявку", en: "Approve request" },
  reject: { uz: "So'rovni rad etish", ru: "Отклонить заявку", en: "Reject request" },
  set_plan: { uz: "Oylik rejani o'zgartirish", ru: "Изменить месячный план", en: "Change monthly plan" },
  budget: { uz: "Budjet", ru: "Бюджет", en: "Budget" },
  amount: { uz: "Summa", ru: "Сумма", en: "Amount" },
  counterparty: { uz: "Kontragent", ru: "Контрагент", en: "Counterparty" },
  description: { uz: "Izoh", ru: "Описание", en: "Description" },
  category: { uz: "Kategoriya", ru: "Категория", en: "Category" },
  source: { uz: "Manba", ru: "Источник", en: "Source" },
  date: { uz: "Sana", ru: "Дата", en: "Date" },
  split: { uz: "Taqsimot", ru: "Распределение", en: "Split" },
  balance_after: { uz: "Keyingi qoldiq", ru: "Остаток после", en: "Balance after" },
  request: { uz: "So'rov", ru: "Заявка", en: "Request" },
  old_plan: { uz: "Hozirgi reja", ru: "Текущий план", en: "Current plan" },
  new_plan: { uz: "Yangi reja", ru: "Новый план", en: "New plan" },
};

const L = (k: string, lang: Lang) => {
  const e = LBL[k];
  return lang === "ru" ? e.ru : lang === "en" ? e.en : e.uz;
};

async function store(u: SessionUser, kind: ActionKind, payload: Record<string, unknown>, card: Omit<ActionCard, "id" | "kind">): Promise<ActionCard> {
  const id = randomToken(12);
  await sql`INSERT INTO ai_actions (id, user_id, kind, payload, expires_at)
    VALUES (${id}, ${u.id}, ${kind}, ${sql.json(payload as never)}, now() + ${`${TTL_MIN} minutes`}::interval)`;
  await audit(u.id, "ai.action.propose", { action_id: id.slice(0, 6), kind });
  return { id, kind, ...card };
}

const userLang = (u: SessionUser): Lang => (isLang(u.lang) ? u.lang : "uz");

// ---------- Proposals (called by AI tools; they validate permissions but change nothing) ----------

export async function proposeRequest(u: SessionUser, p: { fund_id: number; fund_name: string; amount: number; counterparty: string; description: string; category: string }) {
  if (u.role === "head" && p.fund_id !== u.fund_id) throw new HttpError(403, "A department head can only request from their own budget");
  const lang = userLang(u);
  const flags = await checkAnomalies({ fund_id: p.fund_id, amount: p.amount, counterparty: p.counterparty });
  const sim = await simulateSpend(p.fund_id, p.amount);
  return store(u, "create_request", { ...p }, {
    title: L("create_request", lang),
    lines: [
      [L("budget", lang), p.fund_name],
      [L("amount", lang), som(p.amount, lang)],
      [L("counterparty", lang), p.counterparty || "—"],
      [L("description", lang), p.description || "—"],
      ...(p.category ? [[L("category", lang), p.category] as [string, string]] : []),
      [L("balance_after", lang), som((sim as { balance_after: number }).balance_after, lang)],
    ],
    warnings: flags.map((f) => flagText(lang, f as never)),
  });
}

export async function proposeIncome(u: SessionUser, p: { source_id: number; source_name: string; amount: number; date: string | null; counterparty: string; description: string }) {
  if (u.role === "head") throw new HttpError(403, "Only the director or accountant can record income");
  const lang = userLang(u);
  const rules = await sql`SELECT r.fund_id, r.percent::float AS percent, f.name FROM allocation_rules r JOIN funds f ON f.id=r.fund_id
    WHERE r.source_id = ${p.source_id} ORDER BY r.percent DESC, r.fund_id`;
  const splits = splitAmount(p.amount, rules.map((r) => ({ fund_id: r.fund_id, percent: r.percent })));
  const splitText = splits.map((s) => `${rules.find((r) => r.fund_id === s.fund_id)?.name} ${som(s.amount, lang)}`).join(" · ");
  return store(u, "add_income", { ...p }, {
    title: L("add_income", lang),
    lines: [
      [L("source", lang), p.source_name],
      [L("amount", lang), som(p.amount, lang)],
      [L("date", lang), p.date ?? new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" })],
      [L("counterparty", lang), p.counterparty || "—"],
      [L("description", lang), p.description || "—"],
      [L("split", lang), splitText],
    ],
    warnings: [],
  });
}

export async function proposeDecision(u: SessionUser, p: { request_id: number; approve: boolean }) {
  if (u.role !== "director") throw new HttpError(403, "Only the director can approve or reject requests");
  const lang = userLang(u);
  const [r] = await sql`SELECT r.*, f.name AS fund_name FROM expense_requests r JOIN funds f ON f.id=r.fund_id WHERE r.id = ${p.request_id}`;
  if (!r) throw new HttpError(404, `Request #${p.request_id} not found`);
  if (r.status !== "pending") throw new HttpError(409, `Request #${p.request_id} is already ${r.status}`);
  const { decrypt } = await import("../crypto");
  return store(u, "decide_request", { ...p }, {
    title: `${L(p.approve ? "approve" : "reject", lang)} #${p.request_id}`,
    lines: [
      [L("budget", lang), r.fund_name as string],
      [L("amount", lang), som(num(r.amount), lang)],
      [L("counterparty", lang), decrypt(r.counterparty_enc) || "—"],
      [L("description", lang), (r.description as string) || "—"],
    ],
    warnings: ((r.flags as { code: string; data: Record<string, unknown> }[]) ?? []).map((f) => flagText(lang, f)),
  });
}

export async function proposePlan(u: SessionUser, p: { fund_id: number; fund_name: string; monthly_plan: number }) {
  if (u.role !== "director") throw new HttpError(403, "Only the director can change budget plans");
  const lang = userLang(u);
  const [f] = await sql`SELECT monthly_plan FROM funds WHERE id = ${p.fund_id}`;
  return store(u, "set_plan", { ...p }, {
    title: L("set_plan", lang),
    lines: [
      [L("budget", lang), p.fund_name],
      [L("old_plan", lang), som(num(f.monthly_plan), lang)],
      [L("new_plan", lang), som(p.monthly_plan, lang)],
    ],
    warnings: [],
  });
}

// ---------- Confirm / cancel (called only by a person pressing the button) ----------

export async function confirmAction(u: SessionUser, id: string, ip: string | null = null) {
  const [a] = await sql`UPDATE ai_actions SET status = 'running'
    WHERE id = ${id} AND user_id = ${u.id} AND status = 'pending' AND expires_at > now()
    RETURNING kind, payload`;
  if (!a) throw new HttpError(410, "Bu taklif eskirgan yoki allaqachon bajarilgan");
  const p = a.payload as Record<string, unknown>;
  try {
    let result: Record<string, unknown>;
    switch (a.kind as ActionKind) {
      case "create_request": {
        const r = await createExpenseRequest(u, {
          fund_id: Number(p.fund_id), amount: Number(p.amount), counterparty: String(p.counterparty ?? ""),
          description: String(p.description ?? ""), category: String(p.category ?? ""), via: "web",
        });
        result = { request_id: r.id, flags: r.flags.length };
        break;
      }
      case "add_income": {
        const r = await addIncome(u, {
          source_id: Number(p.source_id), amount: Number(p.amount), date: (p.date as string) || undefined,
          counterparty: String(p.counterparty ?? ""), description: String(p.description ?? ""),
        }, ip);
        result = { income_id: (r as { incomeId: number }).incomeId };
        break;
      }
      case "decide_request": {
        const r = await decideRequest(u, Number(p.request_id), Boolean(p.approve), ip);
        result = { request_id: Number(p.request_id), approved: Boolean(p.approve), ledger_id: r.ledgerId };
        break;
      }
      case "set_plan": {
        if (u.role !== "director") throw new HttpError(403, "Faqat direktor");
        await sql`UPDATE funds SET monthly_plan = ${Number(p.monthly_plan)} WHERE id = ${Number(p.fund_id)}`;
        await audit(u.id, "fund.update", { id: p.fund_id, monthly_plan: p.monthly_plan, via: "ai" }, ip);
        result = { fund_id: Number(p.fund_id) };
        break;
      }
      default:
        throw new HttpError(400, "Unknown action");
    }
    await sql`UPDATE ai_actions SET status = 'done', result = ${sql.json(result as never)} WHERE id = ${id}`;
    await audit(u.id, "ai.action.confirm", { action_id: id.slice(0, 6), kind: a.kind, ...result }, ip);
    return { ok: true, kind: a.kind as ActionKind, ...result };
  } catch (e) {
    await sql`UPDATE ai_actions SET status = 'failed' WHERE id = ${id}`;
    throw e;
  }
}

export async function cancelAction(u: SessionUser, id: string) {
  await sql`UPDATE ai_actions SET status = 'cancelled' WHERE id = ${id} AND user_id = ${u.id} AND status = 'pending'`;
  await audit(u.id, "ai.action.cancel", { action_id: id.slice(0, 6) });
  return { ok: true };
}
