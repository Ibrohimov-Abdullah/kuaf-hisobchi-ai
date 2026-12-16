import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const POST = handle(async (req: Request) => {
  const u = await requireUser();
  const { lang } = z.object({ lang: z.enum(["uz", "uzc", "ru", "en"]) }).parse(await req.json());
  await sql`UPDATE users SET lang = ${lang} WHERE id = ${u.id}`;
  return { ok: true };
});
