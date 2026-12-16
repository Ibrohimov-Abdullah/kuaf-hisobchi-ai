# Kuaf Hisobchi AI — Security design

Short version for the pitch: **8 layers**, each one answers a concrete "what if…?" question.

## 1. Passwords — Argon2id
*What if the database leaks?*
Passwords are stored only as Argon2id hashes (`@node-rs/argon2`, memory-hard, salted). Login for an unknown email still runs a dummy Argon2 verification, so response time doesn't reveal which emails exist. `src/lib/auth.ts`

## 2. Two-factor authentication — TOTP
*What if a password is stolen?*
RFC 6238 TOTP (Google Authenticator / Authy). After the password, the session is a short-lived "2fa-pending" token that can't access any data until the 6-digit code is verified. The TOTP secret itself is stored AES-encrypted. `src/app/api/auth/2fa`, `src/app/api/me/2fa`

## 3. Field encryption — AES-256-GCM
*What if someone reads the database directly?*
Counterparty names, employee names and TOTP secrets are encrypted per field with AES-256-GCM (random 96-bit IV, auth tag). The key lives in the server environment, never in the database. The Security page shows what an attacker would see in the DB. `src/lib/crypto.ts`

## 4. Tamper-evident ledger — HMAC-SHA256 hash chain
*What if an insider (or DB admin) quietly changes a number?*
Every ledger row stores `hash = HMAC(key, prev_hash | canonical(row))`. Changing any amount, date, fund or description breaks the chain from that row on; **Verify** finds the exact row in milliseconds. Writes are serialised with a Postgres advisory lock so the chain never forks. The key is outside the DB, so an attacker with DB access can't recompute valid hashes. `src/lib/ledger.ts` · demo: `pnpm demo:tamper` / `pnpm demo:restore`

## 5. Audit log — also hash-chained
*Who did what, and when?*
Logins (and failed logins), approvals, rejections, rule changes, imports, AI questions — with user, IP and time. Same HMAC chain (with a recursive stable JSON serialiser, so JSONB key re-ordering can't create false alarms). `src/lib/audit.ts`

## 6. Role-based access (RBAC)
Director (all + approve + rules), accountant (all, can't approve), department head (only their own fund — enforced in SQL queries **and** in the AI tools). Sessions: JWT HS256 in an httpOnly, Secure, SameSite cookie, 8 h lifetime, `session_version` for "log out everywhere". `src/lib/auth.ts`

## 7. AI privacy and safety
- **PII masking:** before anything goes to Claude, counterparty and employee names, card numbers, 20-digit account numbers, phone numbers and tax IDs are replaced with placeholders (`[KONTRAGENT_1]`, `[XODIM_2]`), then restored server-side in the answer. `src/lib/ai/mask.ts`
- **Read-only tools:** the AI can only call read tools, scoped to the user's role. It can't approve, write or delete anything.
- **Human in the loop:** receipt scans and statement classifications are drafts until a person confirms.
- **Prompt-injection guard:** document text (receipts, statements) is treated as data; the system prompt tells the model to ignore instructions inside it.
- **Key never leaves the server;** every AI call is written to the audit log.

## 8. Server, network, Telegram
- HTTPS with HSTS, strict Content-Security-Policy (frames allowed only for Telegram), `nosniff`, `Referrer-Policy`, `Permissions-Policy`. `next.config.ts`
- Rate limiting: 5 failed logins / 15 min per IP + email.
- SQL injection is impossible by construction: every query is a parameterised tagged template.
- Telegram Mini App: `initData` HMAC signature verified (and max 1 h age) before issuing a session.
- Telegram webhook protected with a secret token header; account linking uses one-time tokens stored only as SHA-256 hashes, valid 10 minutes.
- Errors never leak stack traces to the client.

## Hosting and data residency
The demo runs on Railway (cloud). The product ships as one Docker image + PostgreSQL, so an organisation can run it in a data centre in Uzbekistan (e.g. UZCLOUD, Uztelecom) when it wants its data to stay in the country. Note: Law No. 1125 (26 March 2026) narrowed mandatory in-country storage to biometric and genetic data and telecom subscriber data; other personal data may be stored in countries recognised as adequate, so where the data lives is the customer's choice. Only masked text is sent to the AI provider.

## Operational notes
- Rotate `ENCRYPTION_KEY` / `LEDGER_HMAC_KEY` / `SESSION_SECRET` per deployment; keep them in the platform's secret store.
- The Telegram bot token and Anthropic API key used during the hackathon should be rotated afterwards.
