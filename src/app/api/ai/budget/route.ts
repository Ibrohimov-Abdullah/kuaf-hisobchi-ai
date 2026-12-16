import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { budgetDraft } from "@/lib/ai/features";

export const maxDuration = 120;

export const POST = handle(async () => {
  const u = await requireUser(["director", "accountant"]);
  return budgetDraft(u, u.lang);
});
