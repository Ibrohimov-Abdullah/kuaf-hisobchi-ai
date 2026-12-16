import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { sql, num } from "@/lib/db";
import { decrypt } from "@/lib/crypto";

export const GET = handle(async () => {
  await requireUser(["director", "accountant"]);
  const rows = await sql`SELECT a.id, a.ts, a.action, a.details, a.ip, a.hash, u.full_name_enc FROM audit_log a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 100`;
  return rows.map((r) => ({ id: num(r.id), ts: new Date(r.ts).toISOString(), action: r.action, details: r.details, ip: r.ip, hash: r.hash, user: r.full_name_enc ? decrypt(r.full_name_enc) : "system" }));
});
