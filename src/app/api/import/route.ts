import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser, clientIp } from "@/lib/auth";
import { addIncome, recordBankExpense } from "@/lib/services";
import { audit } from "@/lib/audit";

const Row = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().int().positive(),
  direction: z.enum(["income", "expense"]),
  source_id: z.number().int().nullable(),
  fund_id: z.number().int().nullable(),
  counterparty: z.string().max(200),
  description: z.string().max(500),
  category: z.string().max(100),
});

// Human-confirmed rows only: the AI suggested, a person checked and pressed import.
export const POST = handle(async (req: Request) => {
  const u = await requireUser(["director", "accountant"]);
  const { rows } = z.object({ rows: z.array(Row).max(300) }).parse(await req.json());
  const ip = await clientIp();
  let income = 0, expense = 0;
  for (const r of rows) {
    if (r.direction === "income" && r.source_id) {
      await addIncome(u, { source_id: r.source_id, amount: r.amount, date: r.date, counterparty: r.counterparty, description: r.description }, ip);
      income++;
    } else if (r.direction === "expense" && r.fund_id) {
      await recordBankExpense(u, { ...r, fund_id: r.fund_id });
      expense++;
    }
  }
  await audit(u.id, "import.bank_statement", { income, expense }, ip);
  return { income, expense };
});
