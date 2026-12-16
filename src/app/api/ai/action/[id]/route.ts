import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser, clientIp } from "@/lib/auth";
import { confirmAction, cancelAction } from "@/lib/ai/actions";

export const maxDuration = 60;

/** A person confirms (or cancels) an action the AI prepared. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const { confirm } = z.object({ confirm: z.boolean() }).parse(await req.json());
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(id)) return { ok: false };
  return confirm ? confirmAction(u, id, await clientIp()) : cancelAction(u, id);
});
