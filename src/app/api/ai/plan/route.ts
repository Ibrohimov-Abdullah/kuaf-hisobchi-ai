import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { planCheck } from "@/lib/ai/features";

export const maxDuration = 120;

export const POST = handle(async (req: Request) => {
  const u = await requireUser();
  const b = z.object({ fund_id: z.number().int(), amount: z.number().int().positive(), purpose: z.string().max(300).default("") }).parse(await req.json());
  return planCheck(u, { ...b, lang: u.lang });
});
