import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/crypto";
import { audit } from "@/lib/audit";

// One-time deep link: t.me/<bot>?start=link_<token>. Only the SHA-256 of the token is stored; it expires in 10 minutes.
export const POST = handle(async () => {
  const u = await requireUser();
  const token = randomToken(18);
  await sql`DELETE FROM link_tokens WHERE user_id = ${u.id}`;
  await sql`INSERT INTO link_tokens (token_hash, user_id, expires_at) VALUES (${sha256(token)}, ${u.id}, now() + interval '10 minutes')`;
  const bot = process.env.TELEGRAM_BOT_USERNAME ?? "kuaf_hisobchi_bot";
  return { url: `https://t.me/${bot}?start=link_${token}` };
});

export const DELETE = handle(async () => {
  const u = await requireUser();
  await sql`UPDATE users SET telegram_id = NULL WHERE id = ${u.id}`;
  await audit(u.id, "telegram.unlink");
  return { ok: true };
});
