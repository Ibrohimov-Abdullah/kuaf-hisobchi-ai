import "server-only";
import { Bot, InlineKeyboard, Keyboard, type Context } from "grammy";
import { sql } from "../db";
import { sha256 } from "../crypto";
import { loadUser, type SessionUser } from "../auth";
import { getFunds, monthPeriod } from "../finance";
import { som, somShort, LANG_FULL, isLang } from "../i18n";
import { toCyrillic, toCyrillicHtml } from "../translit";
import { esc, mdToTgHtml } from "../telegram";
import { createExpenseRequest, decideRequest, listRequests } from "../services";
import { audit } from "../audit";
import { requestCard, decisionKeyboard, loadRequestCard } from "./notify";
import { chat, type ChatTurn } from "../ai/chat";
import { scanReceipt, explainRequest, type ReceiptResult } from "../ai/features";
import { confirmAction, cancelAction, type ActionCard } from "../ai/actions";

const appUrl = () => process.env.APP_URL ?? "http://localhost:3000";
const httpsApp = () => appUrl().startsWith("https://");

// Short-lived in-memory state (drafts from scanned receipts, chat history)
const drafts = new Map<string, { userId: number; r: ReceiptResult; fund_id: number; at: number }>();
const histories = new Map<number, ChatTurn[]>();

async function userOf(ctx: Context): Promise<SessionUser | null> {
  if (!ctx.from) return null;
  const [u] = await sql`SELECT id FROM users WHERE telegram_id = ${ctx.from.id}`;
  return u ? loadUser(u.id) : null;
}

function mainMenu() {
  const kb = new Keyboard().text("📊 Balans").text("📝 So'rovlar").row().text("🧾 Chek yuborish").text("🤖 AI yordam");
  if (httpsApp()) kb.row().webApp("📱 Ilovani ochish", `${appUrl()}/tg`);
  return kb.resized().persistent();
}

async function requireLinked(ctx: Context) {
  const u = await userOf(ctx);
  if (!u) {
    await ctx.reply(
      "🔒 Bu bot faqat tashkilot xodimlari uchun.\n\nHisobingizni ulash uchun saytga kiring → <b>Xavfsizlik</b> → <b>Telegramni ulash</b>.\n" + esc(appUrl()),
      { parse_mode: "HTML" },
    );
    return null;
  }
  return u;
}

function actionCardHtml(a: ActionCard) {
  const lines = a.lines.map(([k, v]) => `${esc(k)}: <b>${esc(v)}</b>`).join("\n");
  const warn = a.warnings.length ? `\n\n⚠️ ${a.warnings.map(esc).join("\n⚠️ ")}` : "";
  return `🤖 <b>${esc(a.title)}</b> — AI tayyorladi\n\n${lines}${warn}\n\n<i>Tasdiqlamaguningizcha hech narsa o'zgarmaydi.</i>`;
}

let botInstance: Bot | null = null;

export function getBot(): Bot {
  if (botInstance) return botInstance;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  const bot = new Bot(token);

  // Users who chose "Ўзбекча (кирилл)": every outgoing message and button is converted to Cyrillic.
  const langCache = new Map<number, { lang: string; at: number }>();
  const langOf = async (chatId: number) => {
    const c = langCache.get(chatId);
    if (c && Date.now() - c.at < 60_000) return c.lang;
    const [r] = await sql`SELECT lang FROM users WHERE telegram_id = ${chatId}`;
    const lang = (r?.lang as string) ?? "uz";
    langCache.set(chatId, { lang, at: Date.now() });
    return lang;
  };
  const cyrMarkup = (m: unknown): unknown => {
    if (!m || typeof m !== "object") return m;
    const o = m as Record<string, unknown>;
    const rows = (o.inline_keyboard ?? o.keyboard) as { text?: string }[][] | undefined;
    if (!rows) return m;
    const conv = rows.map((row) => row.map((b) => (typeof b === "string" ? toCyrillic(b) : { ...b, text: b.text ? toCyrillic(b.text) : b.text })));
    return o.inline_keyboard ? { ...o, inline_keyboard: conv } : { ...o, keyboard: conv };
  };
  bot.api.config.use(async (prev, method, payload, signal) => {
    const p = payload as Record<string, unknown>;
    if (typeof p.chat_id === "number" && (method === "sendMessage" || method === "editMessageText") && (await langOf(p.chat_id)) === "uzc") {
      const html = p.parse_mode === "HTML";
      if (typeof p.text === "string") p.text = html ? toCyrillicHtml(p.text) : toCyrillic(p.text);
      if (p.reply_markup) p.reply_markup = cyrMarkup(p.reply_markup);
    }
    return prev(method, payload, signal);
  });
  const forgetLang = (chatId: number) => langCache.delete(chatId);

  bot.command("start", async (ctx) => {
    const payload = ctx.match?.trim();
    if (payload?.startsWith("link_")) {
      const tokenHash = sha256(payload.slice(5));
      const [row] = await sql`DELETE FROM link_tokens WHERE token_hash = ${tokenHash} AND expires_at > now() RETURNING user_id`;
      if (!row) return ctx.reply("⏱ Havola eskirgan yoki noto'g'ri. Saytdan qaytadan oling.");
      await sql`UPDATE users SET telegram_id = NULL WHERE telegram_id = ${ctx.from!.id}`;
      await sql`UPDATE users SET telegram_id = ${ctx.from!.id} WHERE id = ${row.user_id}`;
      await audit(row.user_id, "telegram.link", { telegram_id_hash: sha256(String(ctx.from!.id)).slice(0, 12) });
      const u = await loadUser(row.user_id);
      return ctx.reply(`✅ Ulandi! Assalomu alaykum, <b>${esc(u?.name ?? "")}</b>.\n\nEndi siz:\n• chek/faktura rasmini yuborib xarajat so'rovi yaratasiz\n• so'rovlarni bir tugma bilan tasdiqlaysiz\n• AI dan istalgan moliyaviy savolni so'raysiz`, {
        parse_mode: "HTML",
        reply_markup: mainMenu(),
      });
    }
    const u = await userOf(ctx);
    if (!u) return requireLinked(ctx);
    return ctx.reply(`Assalomu alaykum, <b>${esc(u.name)}</b>! 👋\n<i>Kuaf Hisobchi AI</i> — pulingiz qayerdan kelib, qayerga ketayotganini ko'ring.`, {
      parse_mode: "HTML",
      reply_markup: mainMenu(),
    });
  });

  bot.command(["til", "lang"], async (ctx) => {
    const u = await requireLinked(ctx);
    if (!u) return;
    const kb = new InlineKeyboard();
    (["uz", "uzc", "ru", "en"] as const).forEach((l, i) => {
      kb.text(`${u.lang === l ? "✅ " : ""}${LANG_FULL[l]}`, `lang:${l}`);
      if (i % 2 === 1) kb.row();
    });
    await ctx.reply("🌐 Tilni tanlang / Тилни танланг / Выберите язык:", { reply_markup: kb });
  });

  bot.callbackQuery(/^lang:(\w+)$/, async (ctx) => {
    const u = await userOf(ctx);
    const l = ctx.match[1];
    if (!u || !isLang(l)) return ctx.answerCallbackQuery();
    await sql`UPDATE users SET lang = ${l} WHERE id = ${u.id}`;
    forgetLang(ctx.from.id);
    await ctx.answerCallbackQuery({ text: "✅" });
    await ctx.reply(`✅ ${LANG_FULL[l]}`, { reply_markup: mainMenu() });
  });

  bot.command("help", (ctx) =>
    ctx.reply("📊 Balans — budjetlar holati\n📝 So'rovlar — kutilayotgan xarajatlar\n🧾 Chek rasmini yuboring — AI o'zi to'ldiradi\n🤖 Istalgan savolni yozing — AI javob beradi"),
  );

  bot.hears(/^📊/, async (ctx) => {
    const u = await requireLinked(ctx);
    if (!u) return;
    const funds = await getFunds(monthPeriod(), u.role === "head" ? u.fund_id : null);
    const lines = funds.map((f) => {
      const icon = f.status === "over" ? "🔴" : f.status === "warn" ? "🟠" : "🟢";
      const plan = f.monthly_plan > 0 ? ` · ijro ${f.usage_pct}%` : "";
      return `${icon} <b>${esc(f.name)}</b>: ${somShort(f.balance)} so'm${plan}`;
    });
    const total = funds.reduce((s, f) => s + f.balance, 0);
    await ctx.reply(`📊 <b>Budjetlar qoldig'i</b>\n\n${lines.join("\n")}\n\nJami: <b>${som(total)}</b>`, { parse_mode: "HTML" });
  });

  bot.hears(/^📝/, async (ctx) => {
    const u = await requireLinked(ctx);
    if (!u) return;
    const pending = (await listRequests(u, "pending")).slice(0, 5);
    if (pending.length === 0) return ctx.reply("✨ Kutilayotgan so'rov yo'q.");
    for (const r of pending) {
      await ctx.reply(requestCard(r), {
        parse_mode: "HTML",
        reply_markup: u.role === "director" ? decisionKeyboard(r.id) : undefined,
      });
    }
  });

  bot.hears(/^🧾/, (ctx) =>
    ctx.reply("📸 Chek, faktura yoki hisob-varaq rasmini (yoki PDF) yuboring — AI summani, kontragentni va budjetni o'zi aniqlaydi."),
  );
  bot.hears(/^🤖/, (ctx) =>
    ctx.reply("🤖 Savolingizni yozing. Masalan:\n• <i>Tadbirlar budjetida qancha qoldi?</i>\n• <i>25 mln tadbir xarajati qaysi manbadan moliyalashtirildi?</i>\n• <i>Qaysi faoliyat eng ko'p daromad keltirmoqda?</i>", { parse_mode: "HTML" }),
  );

  // Receipt photo / PDF -> AI scan -> draft
  const onFile = async (ctx: Context, fileId: string, mediaType: string) => {
    const u = await requireLinked(ctx);
    if (!u) return;
    await ctx.replyWithChatAction("typing");
    const wait = await ctx.reply("🔍 AI hujjatni o'qiyapti…");
    try {
      const file = await ctx.api.getFile(fileId);
      if ((file.file_size ?? 0) > 8_000_000) return ctx.reply("Fayl juda katta (8 MB dan oshmasin).");
      const res = await fetch(`https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${file.file_path}`);
      const data = Buffer.from(await res.arrayBuffer()).toString("base64");
      const r = await scanReceipt(u, { data, mediaType });
      await ctx.api.deleteMessage(ctx.chat!.id, wait.message_id).catch(() => {});
      if (!r.is_financial_document || r.amount <= 0) return ctx.reply("🤔 Bu moliyaviy hujjatga o'xshamaydi. Aniqroq rasm yuboring.");
      const key = Math.random().toString(36).slice(2, 10);
      const fund_id = u.role === "head" && u.fund_id ? u.fund_id : r.suggested_fund_id;
      drafts.set(key, { userId: u.id, r, fund_id, at: Date.now() });
      const [f] = await sql`SELECT name FROM funds WHERE id=${fund_id}`;
      const items = r.items.slice(0, 5).map((i) => `   · ${esc(i.name)} — ${somShort(i.total)}`).join("\n");
      const warn = r.warnings.length ? `\n⚠️ ${esc(r.warnings.join("; "))}` : "";
      await ctx.reply(
        `🧾 <b>AI hujjatni o'qidi</b> (ishonch ${Math.round(r.confidence * 100)}%)\n\n` +
          `💰 <b>${som(r.amount)}</b>${r.currency && !/uzs|so/i.test(r.currency) ? ` (${esc(r.currency)})` : ""}\n` +
          `🏢 ${esc(r.counterparty)}\n📅 ${r.date ?? "—"}\n🏷 ${esc(r.category)}\n` +
          (items ? `${items}\n` : "") +
          `\n📂 Taklif qilingan budjet: <b>${esc(f?.name ?? "")}</b>\n<i>${esc(r.fund_reason)}</i>${warn}`,
        {
          parse_mode: "HTML",
          reply_markup: new InlineKeyboard().text("✅ So'rov yuborish", `dr:ok:${key}`).text("📂 Budjetni o'zgartirish", `dr:fund:${key}`).row().text("✖️ Bekor qilish", `dr:no:${key}`),
        },
      );
    } catch (e) {
      console.error(e);
      await ctx.reply("❗ AI hujjatni o'qiy olmadi. Qayta urinib ko'ring.");
    }
  };

  bot.on("message:photo", async (ctx) => {
    const p = ctx.message.photo.at(-1)!;
    await onFile(ctx, p.file_id, "image/jpeg");
  });
  bot.on("message:document", async (ctx) => {
    const d = ctx.message.document;
    const mt = d.mime_type ?? "";
    if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(mt)) return ctx.reply("Faqat rasm yoki PDF yuboring.");
    await onFile(ctx, d.file_id, mt);
  });

  bot.callbackQuery(/^dr:(ok|no|fund|set):([a-z0-9]+)(?::(\d+))?$/, async (ctx) => {
    const [, action, key, fundId] = ctx.match;
    const d = drafts.get(key);
    const u = await userOf(ctx);
    if (!d || !u || d.userId !== u.id) return ctx.answerCallbackQuery({ text: "Qoralama eskirgan", show_alert: true });
    if (action === "no") {
      drafts.delete(key);
      await ctx.editMessageReplyMarkup({ reply_markup: undefined });
      return ctx.answerCallbackQuery({ text: "Bekor qilindi" });
    }
    if (action === "fund") {
      const funds = await sql`SELECT id, name FROM funds ${u.role === "head" ? sql`WHERE id=${u.fund_id}` : sql``} ORDER BY id`;
      const kb = new InlineKeyboard();
      funds.forEach((f, i) => {
        kb.text(f.name, `dr:set:${key}:${f.id}`);
        if (i % 2 === 1) kb.row();
      });
      await ctx.editMessageReplyMarkup({ reply_markup: kb });
      return ctx.answerCallbackQuery();
    }
    if (action === "set") {
      d.fund_id = Number(fundId);
      await ctx.editMessageReplyMarkup({
        reply_markup: new InlineKeyboard().text("✅ So'rov yuborish", `dr:ok:${key}`).text("✖️ Bekor qilish", `dr:no:${key}`),
      });
      const [f] = await sql`SELECT name FROM funds WHERE id=${d.fund_id}`;
      return ctx.answerCallbackQuery({ text: `Budjet: ${f?.name}` });
    }
    // ok -> create request
    drafts.delete(key);
    try {
      const res = await createExpenseRequest(u, {
        fund_id: d.fund_id,
        amount: d.r.amount,
        counterparty: d.r.counterparty,
        description: d.r.description,
        category: d.r.category,
        via: "ai-receipt",
      });
      await ctx.editMessageReplyMarkup({ reply_markup: undefined });
      await ctx.answerCallbackQuery({ text: "Yuborildi" });
      await ctx.reply(`📨 So'rov #${res.id} direktorga yuborildi.${res.flags.length ? `\n⚠️ AI ${res.flags.length} ta ogohlantirish qo'shdi.` : ""}`);
    } catch (e) {
      await ctx.answerCallbackQuery({ text: (e as Error).message, show_alert: true });
    }
  });

  bot.callbackQuery(/^(ap|rj):(\d+)$/, async (ctx) => {
    const u = await userOf(ctx);
    if (!u || u.role !== "director") return ctx.answerCallbackQuery({ text: "Faqat direktor tasdiqlaydi", show_alert: true });
    const id = Number(ctx.match[2]);
    try {
      await decideRequest(u, id, ctx.match[1] === "ap", "telegram");
      const card = await loadRequestCard(id);
      const head = ctx.match[1] === "ap" ? "✅ <b>TASDIQLANDI</b>" : "❌ <b>RAD ETILDI</b>";
      await ctx.editMessageText(`${head}\n\n${requestCard(card!)}`, { parse_mode: "HTML" });
      await ctx.answerCallbackQuery({ text: ctx.match[1] === "ap" ? "Tasdiqlandi, hisobga yozildi" : "Rad etildi" });
    } catch (e) {
      await ctx.answerCallbackQuery({ text: (e as Error).message, show_alert: true });
    }
  });

  bot.callbackQuery(/^ex:(\d+)$/, async (ctx) => {
    const u = await userOf(ctx);
    if (!u) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery({ text: "AI tahlil qilyapti…" });
    try {
      const text = await explainRequest(u, Number(ctx.match[1]), u.lang);
      await ctx.reply(`🤖 <b>AI fikri (#${ctx.match[1]})</b>\n\n${mdToTgHtml(text ?? "—")}`, { parse_mode: "HTML" });
    } catch {
      await ctx.reply("❗ AI hozir javob bera olmadi.");
    }
  });

  // Confirm / cancel an action the AI prepared (human in the loop)
  bot.callbackQuery(/^ai:(ok|no):([A-Za-z0-9_-]+)$/, async (ctx) => {
    const u = await userOf(ctx);
    if (!u) return ctx.answerCallbackQuery();
    const ok = ctx.match[1] === "ok";
    try {
      const r = ok ? await confirmAction(u, ctx.match[2], "telegram") : await cancelAction(u, ctx.match[2]);
      const res = r as { kind?: string; request_id?: number; approved?: boolean };
      const note = !ok
        ? "✖️ Bekor qilindi"
        : res.kind === "create_request" ? `✅ So'rov #${res.request_id} yaratildi va direktorga yuborildi`
        : res.kind === "add_income" ? "✅ Daromad yozildi va budjetlarga taqsimlandi"
        : res.kind === "decide_request" ? (res.approved ? `✅ #${res.request_id} tasdiqlandi` : `✖️ #${res.request_id} rad etildi`)
        : "✅ Bajarildi";
      await ctx.answerCallbackQuery({ text: note.slice(0, 190) });
      await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => {});
      await ctx.reply(note);
    } catch (e) {
      await ctx.answerCallbackQuery({ text: (e as Error).message.slice(0, 190), show_alert: true });
    }
  });

  // Any other text -> AI assistant
  bot.on("message:text", async (ctx) => {
    const u = await requireLinked(ctx);
    if (!u) return;
    const hist = histories.get(u.id) ?? [];
    hist.push({ role: "user", content: ctx.message.text.slice(0, 1000) });
    await ctx.replyWithChatAction("typing");
    try {
      const res = await chat(u, hist);
      hist.push({ role: "assistant", content: res.answer });
      histories.set(u.id, hist.slice(-8));
      await ctx.reply(`${mdToTgHtml(res.answer)}${res.masked ? `\n\n<i>🔒 AI ga ${res.masked} ta maxfiy nom yashirilgan holda yuborildi</i>` : ""}`, { parse_mode: "HTML" });
      for (const a of res.actions) await ctx.reply(actionCardHtml(a), { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("✅ Tasdiqlash", `ai:ok:${a.id}`).text("✖️ Bekor qilish", `ai:no:${a.id}`) });
    } catch (e) {
      console.error(e);
      hist.pop();
      await ctx.reply("❗ AI hozir javob bera olmadi. Birozdan so'ng urinib ko'ring.");
    }
  });

  bot.catch((err) => console.error("bot error", err.error));
  botInstance = bot;
  return bot;
}

export async function setupWebhook() {
  const bot = getBot();
  const url = `${appUrl()}/api/telegram/webhook`;
  await bot.api.setWebhook(url, { secret_token: process.env.TELEGRAM_WEBHOOK_SECRET, drop_pending_updates: false, allowed_updates: ["message", "callback_query"] });
  await bot.api.setMyCommands([
    { command: "start", description: "Bosh menyu" },
    { command: "help", description: "Yordam" },
    { command: "til", description: "Til / Тил / Язык" },
  ]);
  await bot.api
    .setMyDescription(
      "Kuaf Hisobchi AI — tashkilotingiz pulini boshqaruvchi aqlli hisobchi.\n\n📊 Budjetlar qoldig'ini ko'ring\n🧾 Chek rasmini yuboring — AI xarajat so'rovini o'zi to'ldiradi\n✅ So'rovlarni bir tugma bilan tasdiqlang\n🤖 Istalgan savolni bering: «25 mln qaysi pul hisobidan to'landi?»\n\n🔒 Faqat tashkilot xodimlari uchun. Ulash: sayt → Xavfsizlik → Telegramni ulash.",
    )
    .catch(() => {});
  await bot.api.setMyShortDescription("Pul qayerdan kelib, qayerga ketayotganini ko'ring. AI hisobchi, budjetlar, tasdiqlash.").catch(() => {});
  if (httpsApp()) {
    await bot.api.setChatMenuButton({ menu_button: { type: "web_app", text: "Ilova", web_app: { url: `${appUrl()}/tg` } } });
  }
  console.log("[kuaf] telegram webhook set:", url);
}
