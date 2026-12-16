import { handle } from "@/lib/api";
import { requireUser, HttpError } from "@/lib/auth";
import { classifyStatement } from "@/lib/ai/features";
import { parseStatement } from "@/lib/statement";

export const maxDuration = 180;

export const POST = handle(async (req: Request) => {
  const u = await requireUser(["director", "accountant"]);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Fayl yo'q");
  if (file.size > 5_000_000) throw new HttpError(400, "Fayl 5 MB dan katta");
  const rows = await parseStatement(file.name, Buffer.from(await file.arrayBuffer()));
  if (rows.length === 0) throw new HttpError(400, "Faylda tranzaksiya topilmadi");
  if (rows.length > 300) throw new HttpError(400, "Bir martada 300 qatordan ko'p bo'lmasin");
  const res = await classifyStatement(u, rows);
  return { rows: rows.map((r) => ({ ...r, ai: res.rows.find((x) => x.i === r.i) ?? null })), masked: res.masked };
});
