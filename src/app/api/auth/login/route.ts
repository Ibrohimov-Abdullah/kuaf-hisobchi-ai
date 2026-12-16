import { z } from "zod";
import { sql } from "@/lib/db";
import { handle } from "@/lib/api";
import { verifyPassword, dummyVerify, createSession, setSessionCookie, rateLimited, recordFailure, clearFailures, clientIp, HttpError } from "@/lib/auth";
import { audit } from "@/lib/audit";

const Body = z.object({ email: z.string().email().max(120), password: z.string().min(1).max(200) });

export const POST = handle(async (req: Request) => {
  const { email, password } = Body.parse(await req.json());
  const ip = await clientIp();
  const key = `${ip}|${email.toLowerCase()}`;
  if (rateLimited(key)) throw new HttpError(429, "Juda ko'p urinish. 15 daqiqadan so'ng qayta urinib ko'ring.");
  const [u] = await sql`SELECT id, password_hash, totp_enabled, session_version FROM users WHERE email = ${email.toLowerCase()}`;
  // Same error + always run Argon2 -> attacker can't tell if the email exists (no user enumeration)
  const ok = u ? await verifyPassword(u.password_hash, password) : await dummyVerify(password);
  if (!u || !ok) {
    recordFailure(key);
    await audit(u?.id ?? null, "auth.login_failed", { email }, ip);
    throw new HttpError(401, "Email yoki parol noto'g'ri");
  }
  clearFailures(key);
  if (u.totp_enabled) {
    await setSessionCookie(await createSession(u.id, u.session_version, "2fa"));
    return { need2fa: true };
  }
  await setSessionCookie(await createSession(u.id, u.session_version));
  await audit(u.id, "auth.login", {}, ip);
  return { ok: true };
});
