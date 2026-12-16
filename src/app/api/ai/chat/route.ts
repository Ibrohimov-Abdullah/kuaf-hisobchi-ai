import { z } from "zod";
import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { chat } from "@/lib/ai/chat";

export const maxDuration = 120;

const Body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).min(1).max(30),
  lang: z.string().max(5).optional(),
});

export const POST = handle(async (req: Request) => {
  const u = await requireUser();
  const { messages, lang } = Body.parse(await req.json());
  return chat(u, messages, lang);
});
