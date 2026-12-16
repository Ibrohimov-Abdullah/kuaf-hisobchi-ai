import "server-only";
import crypto from "node:crypto";

/**
 * Field-level encryption: AES-256-GCM (authenticated encryption).
 * A stolen database dump shows only ciphertext for names and counterparties.
 * Format: v1.<iv b64>.<auth tag b64>.<ciphertext b64>
 */
function key(name: string): Buffer {
  const raw = process.env[name];
  if (!raw) throw new Error(`${name} is not set`);
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32) throw new Error(`${name} must be 32 bytes (base64)`);
  return buf;
}

export function encrypt(plain: string | null | undefined): string | null {
  if (plain === null || plain === undefined || plain === "") return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key("ENCRYPTION_KEY"), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), ct.toString("base64")].join(".");
}

export function decrypt(enc: string | null | undefined): string {
  if (!enc) return "";
  const [v, iv, tag, ct] = enc.split(".");
  if (v !== "v1") throw new Error("Unknown ciphertext version");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key("ENCRYPTION_KEY"), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(ct, "base64")), decipher.final()]).toString("utf8");
}

/** HMAC-SHA256 with the server-only ledger key. Without the key nobody can forge a valid chain. */
export function hmac(data: string): string {
  return crypto.createHmac("sha256", key("LEDGER_HMAC_KEY")).update(data).digest("hex");
}

export function sha256(data: string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

export function randomToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Deterministic JSON (sorted keys) so the same row always hashes the same way. */
export function canonical(obj: Record<string, unknown>): string {
  return JSON.stringify(
    Object.keys(obj)
      .sort()
      .reduce<Record<string, unknown>>((acc, k) => {
        const v = obj[k];
        acc[k] = v instanceof Date ? v.toISOString() : typeof v === "bigint" ? v.toString() : v ?? null;
        return acc;
      }, {}),
  );
}

export const GENESIS_HASH = "0".repeat(64);

/** Recursively key-sorted JSON (JSONB re-orders keys, so we never rely on insertion order). */
export function stable(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
    .join(",")}}`;
}
