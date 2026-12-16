import { handle } from "@/lib/api";
import { requireUser, HttpError } from "@/lib/auth";
import { explainRequest } from "@/lib/ai/features";

export const maxDuration = 60;

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const text = await explainRequest(u, Number(id), u.lang);
  if (text === null) throw new HttpError(404, "Topilmadi");
  return { text };
});
