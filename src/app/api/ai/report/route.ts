import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { monthlyReport } from "@/lib/ai/features";

export const maxDuration = 120;

export const POST = handle(async (req: Request) => {
  const u = await requireUser(["director", "accountant"]);
  const b = z.object({ month: z.string().nullable().default(null) }).parse(await req.json());
  return monthlyReport(u, b.month, u.lang);
});
