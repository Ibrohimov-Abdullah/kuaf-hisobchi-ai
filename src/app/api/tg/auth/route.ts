import { z } from "zod";
import { handle } from "@/lib/api";
import { sql } from "@/lib/db";
import { createSession, setSessionCookie, HttpError } from "@/lib/auth";
import { verifyInitData } from "@/lib/telegram";
import { audit } from "@/lib/audit";

// Mini App login: Telegram signs initData with our bot token; we verify the HMAC, then issue a session.
export const POST = handle(async (req: Request) => {
  const { initData } = z.object({ initData: z.string().max(4096) }).parse(await req.json());
  const tgUser = verifyInitData(initData);
  if (!tgUser) throw new HttpError(401, "Telegram imzosi noto'g'ri");
  const [u] = await sql`SELECT id, session_version FROM users WHERE telegram_id = ${tgUser.id}`;
  if (!u) throw new HttpError(403, "not_linked");
  const token = await createSession(u.id, u.session_version);
  await setSessionCookie(token);
  await audit(u.id, "auth.login", { via: "telegram_miniapp" });
  return { token };
});
