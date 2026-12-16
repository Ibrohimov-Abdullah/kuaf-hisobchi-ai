import { z } from "zod";
import QRCode from "qrcode";
import { handle } from "@/lib/api";
import { requireUser, newTotpSecret, totpUri, checkTotp, HttpError } from "@/lib/auth";
import { sql } from "@/lib/db";
import { encrypt, decrypt } from "@/lib/crypto";
import { audit } from "@/lib/audit";

const Body = z.object({ action: z.enum(["setup", "enable", "disable"]), code: z.string().optional() });

export const POST = handle(async (req: Request) => {
  const u = await requireUser();
  const { action, code } = Body.parse(await req.json());
  if (action === "setup") {
    if (u.totp_enabled) throw new HttpError(400, "2FA allaqachon yoqilgan");
    const secret = newTotpSecret();
    await sql`UPDATE users SET totp_secret_enc = ${encrypt(secret)} WHERE id = ${u.id}`;
    const uri = totpUri(u.email, secret);
    return { qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }), secret };
  }
  const [row] = await sql`SELECT totp_secret_enc FROM users WHERE id = ${u.id}`;
  if (!row.totp_secret_enc || !(await checkTotp(decrypt(row.totp_secret_enc), code ?? ""))) throw new HttpError(400, "Kod noto'g'ri");
  if (action === "enable") {
    await sql`UPDATE users SET totp_enabled = TRUE WHERE id = ${u.id}`;
    await audit(u.id, "security.2fa_enabled");
  } else {
    await sql`UPDATE users SET totp_enabled = FALSE, totp_secret_enc = NULL WHERE id = ${u.id}`;
    await audit(u.id, "security.2fa_disabled");
  }
  return { ok: true };
});
