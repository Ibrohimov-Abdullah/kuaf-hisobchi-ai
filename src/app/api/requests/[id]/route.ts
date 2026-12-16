import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser, clientIp } from "@/lib/auth";
import { decideRequest } from "@/lib/services";

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await requireUser(["director"]);
  const { id } = await ctx.params;
  const { approve } = z.object({ approve: z.boolean() }).parse(await req.json());
  return decideRequest(u, Number(id), approve, await clientIp());
});
