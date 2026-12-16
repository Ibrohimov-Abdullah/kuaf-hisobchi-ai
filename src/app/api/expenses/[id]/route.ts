import { handle } from "@/lib/api";
import { requireUser, fundScope, HttpError } from "@/lib/auth";
import { traceExpense } from "@/lib/finance";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const tr = await traceExpense(Number(id));
  if (!tr) throw new HttpError(404, "Topilmadi");
  const scope = fundScope(u);
  if (scope && tr.fund_id !== scope) throw new HttpError(403, "Ruxsat yo'q");
  return tr;
});
