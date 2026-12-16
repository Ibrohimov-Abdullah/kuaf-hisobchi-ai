import "server-only";
import { sql, num } from "./db";
import { encrypt, decrypt } from "./crypto";
import { appendLedger, recordIncome } from "./ledger";
import { audit } from "./audit";
import { checkAnomalies, getFunds, monthPeriod } from "./finance";
import type { SessionUser } from "./auth";
import { HttpError } from "./auth";
import { notifyDirectorsNewRequest, notifyRequester, notifyFundAlert } from "./bot/notify";

/** Shared business logic: used by the website, the Telegram bot and the AI. */

export async function createExpenseRequest(
  u: SessionUser,
  p: { fund_id: number; amount: number; counterparty: string; description: string; category: string; via: "web" | "telegram" | "ai-receipt" },
) {
  if (u.role === "head" && p.fund_id !== u.fund_id) throw new HttpError(403, "Faqat o'z budjetingizdan so'rov yubora olasiz");
  const [f] = await sql`SELECT id FROM funds WHERE id = ${p.fund_id}`;
  if (!f) throw new HttpError(400, "Budjet topilmadi");
  const flags = await checkAnomalies({ fund_id: p.fund_id, amount: p.amount, counterparty: p.counterparty });
  const [r] = await sql`
    INSERT INTO expense_requests (fund_id, amount, counterparty_enc, description, category, requested_by, via, flags)
    VALUES (${p.fund_id}, ${p.amount}, ${encrypt(p.counterparty)}, ${p.description}, ${p.category}, ${u.id}, ${p.via}, ${sql.json(flags as never)})
    RETURNING id`;
  await audit(u.id, "request.create", { request_id: r.id, fund_id: p.fund_id, amount: p.amount, via: p.via });
  notifyDirectorsNewRequest(r.id).catch((e) => console.error("notify failed", e));
  return { id: r.id as number, flags };
}

export async function decideRequest(u: SessionUser, requestId: number, approve: boolean, ip: string | null = null) {
  if (u.role !== "director") throw new HttpError(403, "Faqat direktor tasdiqlaydi");
  const result = await sql.begin(async (tx) => {
    const [r] = await tx`SELECT * FROM expense_requests WHERE id = ${requestId} FOR UPDATE`;
    if (!r) throw new HttpError(404, "So'rov topilmadi");
    if (r.status !== "pending") throw new HttpError(409, "So'rov allaqachon ko'rib chiqilgan");
    let ledgerId: number | null = null;
    if (approve) {
      ledgerId = await appendLedger(tx as never, {
        ts: new Date(),
        kind: "expense",
        amount: num(r.amount),
        fund_id: r.fund_id,
        counterparty: decrypt(r.counterparty_enc),
        description: r.description,
        category: r.category,
        created_by: u.id,
      });
    }
    await tx`UPDATE expense_requests SET status = ${approve ? "approved" : "rejected"}, decided_by = ${u.id},
      decided_at = now(), ledger_id = ${ledgerId} WHERE id = ${requestId}`;
    return { fund_id: r.fund_id as number, amount: num(r.amount), ledgerId, requested_by: r.requested_by as number | null };
  });
  await audit(u.id, approve ? "request.approve" : "request.reject", { request_id: requestId, amount: result.amount, ledger_id: result.ledgerId }, ip);
  notifyRequester(requestId).catch((e) => console.error("notify failed", e));
  if (approve) {
    const [f] = await getFunds(monthPeriod(), result.fund_id);
    if (f && f.status !== "ok") notifyFundAlert(f).catch(() => {});
  }
  return result;
}

export async function addIncome(
  u: SessionUser,
  p: { source_id: number; amount: number; date?: string; counterparty: string; description: string },
  ip: string | null = null,
) {
  if (u.role === "head") throw new HttpError(403, "Ruxsat yo'q");
  const ts = p.date ? new Date(`${p.date}T12:00:00+05:00`) : new Date();
  const res = await sql.begin((tx) =>
    recordIncome(tx as never, { ts, source_id: p.source_id, amount: p.amount, counterparty: p.counterparty, description: p.description, created_by: u.id }),
  );
  await audit(u.id, "income.create", { income_id: res.incomeId, source_id: p.source_id, amount: p.amount }, ip);
  return res;
}

export async function listRequests(u: SessionUser, status?: string) {
  const rows = await sql`
    SELECT r.*, f.name AS fund_name, u.full_name_enc AS requester_enc
    FROM expense_requests r JOIN funds f ON f.id = r.fund_id LEFT JOIN users u ON u.id = r.requested_by
    WHERE ${u.role === "head" ? sql`r.fund_id = ${u.fund_id}` : sql`TRUE`}
      AND ${status ? sql`r.status = ${status}` : sql`TRUE`}
    ORDER BY (r.status = 'pending') DESC, r.created_at DESC LIMIT 200`;
  return rows.map((r) => ({
    id: r.id as number,
    fund_id: r.fund_id as number,
    fund_name: r.fund_name as string,
    amount: num(r.amount),
    counterparty: decrypt(r.counterparty_enc),
    description: r.description as string,
    category: r.category as string,
    status: r.status as string,
    flags: r.flags as { code: string; level: string; data: Record<string, unknown> }[],
    via: r.via as string,
    requester: r.requester_enc ? decrypt(r.requester_enc) : "",
    ledger_id: r.ledger_id ? num(r.ledger_id) : null,
    created_at: new Date(r.created_at).toISOString(),
    decided_at: r.decided_at ? new Date(r.decided_at).toISOString() : null,
  }));
}

/** Expense already paid by the bank (from an imported statement): goes straight to the ledger. */
export async function recordBankExpense(
  u: SessionUser,
  p: { fund_id: number; amount: number; date: string; counterparty: string; description: string; category: string },
) {
  if (u.role === "head") throw new HttpError(403, "Ruxsat yo'q");
  return sql.begin((tx) =>
    appendLedger(tx as never, {
      ts: new Date(`${p.date}T12:00:00+05:00`),
      kind: "expense",
      amount: p.amount,
      fund_id: p.fund_id,
      counterparty: p.counterparty,
      description: p.description,
      category: p.category,
      created_by: u.id,
    }),
  );
}
