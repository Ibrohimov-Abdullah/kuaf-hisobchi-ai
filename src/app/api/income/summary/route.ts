import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { incomeSummary } from "@/lib/ai/features";

export const maxDuration = 60;

export const GET = handle(async (req: Request) => {
  const u = await requireUser(["director", "accountant"]);
  const q = new URL(req.url).searchParams;
  return incomeSummary(u, q.get("month"), q.get("lang") ?? u.lang, q.get("fresh") === "1");
});
