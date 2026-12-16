import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { createExpenseRequest, listRequests } from "@/lib/services";

export const GET = handle(async (req: Request) => {
  const u = await requireUser();
  return listRequests(u, new URL(req.url).searchParams.get("status") ?? undefined);
});

const Body = z.object({
  fund_id: z.number().int(),
  amount: z.number().int().positive().max(100_000_000_000),
  counterparty: z.string().max(200).default(""),
  description: z.string().max(500).default(""),
  category: z.string().max(100).default(""),
  via: z.enum(["web", "ai-receipt"]).default("web"),
});

export const POST = handle(async (req: Request) => {
  const u = await requireUser();
  return createExpenseRequest(u, Body.parse(await req.json()));
});
