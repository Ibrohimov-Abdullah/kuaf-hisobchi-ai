import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const GET = handle(async () => {
  const u = await requireUser();
  const funds = await sql`SELECT id, name, color FROM funds ORDER BY id`;
  const sources = await sql`SELECT id, name, color FROM sources ORDER BY id`;
  const [p] = u.role === "director" ? await sql`SELECT COUNT(*)::int AS n FROM expense_requests WHERE status='pending'` : [{ n: 0 }];
  return {
    user: u,
    funds: u.role === "head" ? funds.filter((f) => f.id === u.fund_id) : funds,
    sources: u.role === "head" ? [] : sources,
    pending: p.n,
    bot: process.env.TELEGRAM_BOT_USERNAME ?? null,
    ai: !!process.env.ANTHROPIC_API_KEY,
  };
});
