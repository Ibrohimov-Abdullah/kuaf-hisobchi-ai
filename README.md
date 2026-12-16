# Kuaf Hisobchi AI

**Pulingiz qayerdan kelib, qayerga ketayotganini ko'ring.**

Web app + Telegram bot + Telegram Mini App for managing an organisation's money flows. Every so'm is traced from **source → budget (fund) → expense → balance**, with Claude AI on top and tamper-evident security underneath.

Hackathon track: *Tashkilot moliyaviy oqimlarini boshqarish va nazorat qilish.*

**Live demo:** https://web-production-f409bb72.up.railway.app · **Telegram:** [@kuaf_hisobchi_bot](https://t.me/kuaf_hisobchi_bot)

## What it does

| | |
|---|---|
| **Virtual budgets** | One bank account, split into funds (Ish haqi, Tadbirlar, IT…). Every income is auto-split by percentage rules per source. |
| **"Qaysi pul to'ladi?"** | Any expense shows which sources paid for it (e.g. the 25 mln event: 63% main activity, 28% extra services, 9% rent) and the fund balance before/after. |
| **Money-flow diagram** | Sankey: sources → funds → expense categories → remaining. |
| **Approval flow** | Department heads request, the director approves on the web or with one tap in Telegram. Anomaly flags: duplicate payment, 3× larger than usual, over plan, not enough balance, below reserve, short runway. |
| **AI (Claude)** | Chat in UZ/RU/EN with live data via tools · receipt/invoice scan · bank-statement classification · what-if check · monthly report · next-month budget proposal · "AI opinion" on each request. |
| **AI that does the work** | "Tadbirlar budjetidan 3 mln so'rov yarat" → the AI prepares a confirmation card (request, income, approve/reject, plan change). Nothing is written until a person presses **Tasdiqlash**; proposals are one-time, expire in 30 min, run with the user's own permissions and are audited. Works in the web app and in Telegram. The AI addresses the director and accountant as **"Boy ota"** and department heads as **"Xo'jayin"**. |
| **4 languages** | O'zbek (lotin), **Ўзбек (кирилл)**, Русский, English. Cyrillic mode converts the whole page live, including database names and AI answers; the bot has `/til`. |
| **Income insight** | Per-source cards, an AI summary of the month, and a detail page for every payment: how it was split, what each budget spent afterwards, and its hash-chain proof. |
| **First-visit guide** | A 6-step tour for new users (reopen with the **?** button); budgets page explains plan / balance / execution / reserve. |
| **Security** | Argon2id, TOTP 2FA, AES-256-GCM field encryption, HMAC hash-chained ledger + audit log, RBAC, PII masking before AI. See [docs/SECURITY.md](docs/SECURITY.md). |

## Demo accounts

Password for all: `Kuaf2026!demo`

| Email | Role | Sees |
|---|---|---|
| `direktor@kuaf.uz` | Director | everything, approves, edits rules |
| `buxgalter@kuaf.uz` | Accountant | everything, enters income/import, cannot approve |
| `tadbir@kuaf.uz` | Head of "Tadbirlar" | only their own fund |

## Run locally

Requires Node 22+, pnpm and PostgreSQL 15+.

```bash
pnpm install
```

Create `.env.local`:

```
DATABASE_URL=postgres://USER@localhost:5432/kuaf_hisobchi
APP_URL=http://localhost:3000
ANTHROPIC_API_KEY=...
TELEGRAM_BOT_TOKEN=...
TELEGRAM_BOT_USERNAME=kuaf_hisobchi_bot
ENCRYPTION_KEY=<openssl rand -base64 32>
LEDGER_HMAC_KEY=<openssl rand -base64 32>
SESSION_SECRET=<openssl rand -base64 32>
TELEGRAM_WEBHOOK_SECRET=<openssl rand -hex 24>
```

```bash
pnpm db:seed
```

```bash
pnpm dev
```

```bash
pnpm bot:dev
```

(`bot:dev` runs the bot with long polling. In production the bot runs inside the web app through the webhook `/api/telegram/webhook`, set up automatically when `APP_URL` is https.)

## Live demo script

1. Log in as `direktor@kuaf.uz` → dashboard: KPIs, alerts, money-flow diagram.
2. **Xarajatlar** → request #50 (25 mln, Yangi yil tadbiri) shows AI flags → **AI fikri** → **Tasdiqlash** (or approve in Telegram).
3. Click the trace icon → "Qaysi pul to'ladi?" breakdown by source.
4. **AI yordamchi** → "Nur Servis MChJ ga dekabrda qancha to'landi? Shubhali narsa bormi?" → AI finds the duplicate payment.
5. **Bank ko'chirmasi** → upload `public/demo/bank-kochirma-dekabr.csv` → AI classifies rows → import.
6. **Hisobot va reja** → what-if simulator, AI budget proposal, monthly report.
7. **Tamper demo:** `pnpm demo:tamper` (changes one amount directly in SQL) → **Xavfsizlik → Hozir tekshirish** turns red and names the row → `pnpm demo:restore`.

Reset everything to the demo state at any time with `pnpm db:seed`.

## Stack

Next.js 16 (App Router, TypeScript) · PostgreSQL · Claude Opus 5.5 via `@anthropic-ai/sdk` (server-side only) · grammY (Telegram) · Recharts · Tailwind CSS v4 · Docker.

## Deploy

`Dockerfile` builds a standalone image. On Railway: add a Postgres service, set the env vars above (with `APP_URL` = the public https URL and `SEED_DEMO=1` for a demo database), deploy. The schema is created on start. The same image runs in any data centre, including ones in Uzbekistan.
