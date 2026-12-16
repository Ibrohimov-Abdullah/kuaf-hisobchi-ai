import { handle } from "@/lib/api";
import { requireUser, clearSessionCookie } from "@/lib/auth";
import { sql } from "@/lib/db";
import { audit } from "@/lib/audit";

// Bumps session_version: every existing session on every device becomes invalid
export const POST = handle(async () => {
  const u = await requireUser();
  await sql`UPDATE users SET session_version = session_version + 1 WHERE id = ${u.id}`;
  await clearSessionCookie();
  await audit(u.id, "auth.logout_all");
  return { ok: true };
});
