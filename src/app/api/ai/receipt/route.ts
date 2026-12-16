import { handle } from "@/lib/api";
import { requireUser, HttpError } from "@/lib/auth";
import { scanReceipt } from "@/lib/ai/features";

export const maxDuration = 120;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];

export const POST = handle(async (req: Request) => {
  const u = await requireUser();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Fayl yo'q");
  if (!TYPES.includes(file.type)) throw new HttpError(400, "Faqat rasm yoki PDF");
  if (file.size > 8_000_000) throw new HttpError(400, "Fayl 8 MB dan katta");
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  // The file is processed in memory and never stored on our server.
  return scanReceipt(u, { data, mediaType: file.type });
});
