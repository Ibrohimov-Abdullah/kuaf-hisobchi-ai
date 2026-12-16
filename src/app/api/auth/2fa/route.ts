import { z } from "zod";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { handle } from "@/lib/api";
import { readToken, createSession, setSessionCookie, checkTotp, SESSION_COOKIE, HttpError, clientIp, rateLimited, recordFailure, clearFailures } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { audit } from "@/lib/audit";

const Body = z.object({ code: z.string().regex(/^\d{6}$/) });

export const POST = handle(async (req: Request) => {
  const { code } = Body.parse(await req.json());
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const t = token ? await readToken(token) : null;
  if (!t || t.stage !== "2fa") throw new HttpError(401, "Sessiya tugadi, qaytadan kiring");
  const ip = await clientIp();
  const key = `2fa|${t.userId}`;
  if (rateLimited(key)) throw new HttpError(429, "Juda ko'p urinish");
  const [u] = await sql`SELECT id, totp_secret_enc, session_version FROM users WHERE id = ${t.userId}`;
  if (!u || !(await checkTotp(decrypt(u.totp_secret_enc), code))) {
    recordFailure(key);
    await audit(t.userId, "auth.2fa_failed", {}, ip);
    throw new HttpError(401, "Kod noto'g'ri");
  }
  clearFailures(key);
  await setSessionCookie(await createSession(u.id, u.session_version));
  await audit(u.id, "auth.login", { with2fa: true }, ip);
  return { ok: true };
});
