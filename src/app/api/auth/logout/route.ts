import { handle } from "@/lib/api";
import { clearSessionCookie, getUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const POST = handle(async () => {
  const u = await getUser();
  await clearSessionCookie();
  if (u) await audit(u.id, "auth.logout");
  return { ok: true };
});
