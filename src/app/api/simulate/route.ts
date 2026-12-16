import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser, HttpError } from "@/lib/auth";
import { simulateSpend } from "@/lib/finance";

export const POST = handle(async (req: Request) => {
  const u = await requireUser();
  const b = z.object({ fund_id: z.number().int(), amount: z.number().int().positive() }).parse(await req.json());
  if (u.role === "head" && b.fund_id !== u.fund_id) throw new HttpError(403, "Ruxsat yo'q");
  return simulateSpend(b.fund_id, b.amount);
});
