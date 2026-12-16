import "server-only";
import { Api, InlineKeyboard } from "grammy";
import { sql, num } from "../db";
import { decrypt } from "../crypto";
import { som, somShort, flagText } from "../i18n";
import { esc } from "../telegram";
import type { FundRow } from "../finance";

let api: Api | null = null;
function tg() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  api ??= new Api(token);
  return api;
}

export function requestCard(r: {
  id: number; amount: number; fund_name: string; counterparty: string; description: string; requester: string; via: string;
  flags: { code: string; level: string; data: Record<string, unknown> }[];
}) {
  const flags = r.flags.length
    ? "\n\n" + r.flags.map((f) => `${f.level === "danger" ? "🔴" : f.level === "warn" ? "🟠" : "🔵"} ${esc(flagText("uz", f))}`).join("\n")
    : "\n\n🟢 Shubhali holat aniqlanmadi";
  return (
    `🧾 <b>Xarajat so'rovi #${r.id}</b>\n` +
    `💰 <b>${som(r.amount)}</b>\n` +
    `📂 Budjet: <b>${esc(r.fund_name)}</b>\n` +
    `🏢 ${esc(r.counterparty || "—")}\n` +
    `📝 ${esc(r.description || "—")}\n` +
    `👤 ${esc(r.requester || "—")}${r.via === "telegram" || r.via === "ai-receipt" ? " (Telegram)" : ""}` +
    flags
  );
}

export function decisionKeyboard(id: number) {
  return new InlineKeyboard()
    .text("✅ Tasdiqlash", `ap:${id}`)
    .text("❌ Rad etish", `rj:${id}`)
    .row()
    .text("🤖 AI fikri", `ex:${id}`);
}

export async function loadRequestCard(id: number) {
  const [r] = await sql`SELECT r.*, f.name AS fund_name, u.full_name_enc AS req_enc FROM expense_requests r
    JOIN funds f ON f.id=r.fund_id LEFT JOIN users u ON u.id=r.requested_by WHERE r.id=${id}`;
  if (!r) return null;
  return {
    id: r.id as number,
    status: r.status as string,
    amount: num(r.amount),
    fund_name: r.fund_name as string,
    counterparty: decrypt(r.counterparty_enc),
    description: r.description as string,
    requester: r.req_enc ? decrypt(r.req_enc) : "",
    requested_by: r.requested_by as number | null,
    via: r.via as string,
    flags: r.flags as { code: string; level: string; data: Record<string, unknown> }[],
  };
}

export async function notifyDirectorsNewRequest(id: number) {
  const bot = tg();
  if (!bot) return;
  const card = await loadRequestCard(id);
  if (!card) return;
  const directors = await sql`SELECT telegram_id FROM users WHERE role='director' AND telegram_id IS NOT NULL`;
  for (const d of directors) {
    await bot.sendMessage(Number(d.telegram_id), "🔔 Yangi so'rov\n\n" + requestCard(card), {
      parse_mode: "HTML",
      reply_markup: decisionKeyboard(id),
    }).catch((e) => console.error("tg send failed", e.description ?? e));
  }
}

export async function notifyRequester(id: number) {
  const bot = tg();
  if (!bot) return;
  const card = await loadRequestCard(id);
  if (!card?.requested_by) return;
  const [u] = await sql`SELECT telegram_id FROM users WHERE id=${card.requested_by} AND telegram_id IS NOT NULL`;
  if (!u) return;
  const ok = card.status === "approved";
  await bot.sendMessage(
    Number(u.telegram_id),
    `${ok ? "✅" : "❌"} So'rov #${id} ${ok ? "tasdiqlandi" : "rad etildi"}: <b>${som(card.amount)}</b> — ${esc(card.fund_name)}`,
    { parse_mode: "HTML" },
  ).catch(() => {});
}

export async function notifyFundAlert(f: FundRow) {
  const bot = tg();
  if (!bot) return;
  const targets = await sql`SELECT telegram_id FROM users WHERE telegram_id IS NOT NULL AND (role='director' OR fund_id=${f.id})`;
  const msg = `🚨 <b>${esc(f.name)}</b> budjeti oylik rejaning <b>${f.usage_pct}%</b> ini ishlatdi.\nQoldiq: ${somShort(f.balance)} so'm`;
  for (const t of targets) await bot.sendMessage(Number(t.telegram_id), msg, { parse_mode: "HTML" }).catch(() => {});
}
