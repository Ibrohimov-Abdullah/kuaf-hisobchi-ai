import "server-only";
import { hash as argonHash, verify as argonVerify } from "@node-rs/argon2";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { generateSecret, generateURI, verify as totpVerify } from "otplib";
import { sql } from "./db";
import { decrypt } from "./crypto";

export type Role = "director" | "accountant" | "head";

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  fund_id: number | null;
  lang: string;
  totp_enabled: boolean;
  telegram_linked: boolean;
}

// ---------- Passwords: Argon2id (memory-hard, resists GPU cracking) ----------
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1, algorithm: 2 /* Argon2id */ } as const;
export const hashPassword = (pw: string) => argonHash(pw, ARGON);
export const verifyPassword = (hashStr: string, pw: string) => argonVerify(hashStr, pw).catch(() => false);
// Used when the email doesn't exist, so the response takes the same time (no user enumeration by timing)
let dummyHash: Promise<string> | null = null;
export async function dummyVerify(pw: string) {
  dummyHash ??= hashPassword("timing-equaliser");
  await verifyPassword(await dummyHash, pw);
  return false;
}

// ---------- Sessions: signed JWT (HS256) in an httpOnly cookie, 8h lifetime ----------
export const SESSION_COOKIE = "kh_session";
const SESSION_TTL = 60 * 60 * 8;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set");
  return new TextEncoder().encode(s);
}

export async function createSession(userId: number, sessionVersion: number, stage: "full" | "2fa" = "full") {
  return new SignJWT({ v: sessionVersion, stage })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(stage === "2fa" ? "5m" : `${SESSION_TTL}s`)
    .sign(secret());
}

export async function readToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return { userId: Number(payload.sub), v: Number(payload.v), stage: payload.stage as "full" | "2fa" };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  const secure = process.env.NODE_ENV === "production";
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true, // JavaScript can't read it -> XSS can't steal the session
    secure,
    sameSite: secure ? "none" : "lax", // "none" lets the Telegram Web iframe keep the session
    path: "/",
    maxAge: SESSION_TTL,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Current user from cookie or Bearer token (Mini App). Returns null if not logged in. */
export async function getUser(): Promise<SessionUser | null> {
  const h = await headers();
  const bearer = h.get("authorization")?.replace(/^Bearer\s+/i, "");
  const token = bearer || (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const t = await readToken(token);
  if (!t || t.stage !== "full") return null;
  return loadUser(t.userId, t.v);
}

export async function loadUser(id: number, sessionVersion?: number): Promise<SessionUser | null> {
  const [u] = await sql`SELECT id, email, full_name_enc, role, fund_id, lang, totp_enabled, telegram_id, session_version
    FROM users WHERE id = ${id}`;
  if (!u) return null;
  if (sessionVersion !== undefined && u.session_version !== sessionVersion) return null; // revoked
  return {
    id: u.id,
    email: u.email,
    name: decrypt(u.full_name_enc),
    role: u.role,
    fund_id: u.fund_id,
    lang: u.lang,
    totp_enabled: u.totp_enabled,
    telegram_linked: u.telegram_id !== null,
  };
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Require login and (optionally) one of the given roles. */
export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const u = await getUser();
  if (!u) throw new HttpError(401, "Tizimga kiring");
  if (roles && !roles.includes(u.role)) throw new HttpError(403, "Ruxsat yo'q");
  return u;
}

/** Department heads only ever see their own fund. Returns the fund filter or null (= all funds). */
export function fundScope(u: SessionUser): number | null {
  return u.role === "head" ? u.fund_id : null;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

// ---------- Brute-force protection: 5 failed attempts per 15 min per IP+email ----------
const attempts = new Map<string, { count: number; until: number }>();
export function rateLimited(key: string): boolean {
  const a = attempts.get(key);
  return !!a && a.count >= 5 && a.until > Date.now();
}
export function recordFailure(key: string) {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || a.until < now) attempts.set(key, { count: 1, until: now + 15 * 60_000 });
  else a.count++;
}
export function clearFailures(key: string) {
  attempts.delete(key);
}

// ---------- 2FA: TOTP (RFC 6238), works with Google Authenticator / Authy ----------
export const newTotpSecret = () => generateSecret();
export const totpUri = (email: string, secretStr: string) =>
  generateURI({ issuer: "Kuaf Hisobchi AI", label: email, secret: secretStr });
export async function checkTotp(secretStr: string, token: string) {
  if (!/^\d{6}$/.test(token)) return false;
  try {
    const r = await totpVerify({ secret: secretStr, token, epochTolerance: 30 });
    return r.valid;
  } catch {
    return false;
  }
}
