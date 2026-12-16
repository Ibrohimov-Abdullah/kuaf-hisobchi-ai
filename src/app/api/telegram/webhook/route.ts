import { webhookCallback } from "grammy";
import { getBot } from "@/lib/bot/bot";

// Telegram sends the secret in X-Telegram-Bot-Api-Secret-Token; grammY rejects requests without it.
let cb: ((req: Request) => Promise<Response>) | null = null;

export async function POST(req: Request) {
  cb ??= webhookCallback(getBot(), "std/http", { secretToken: process.env.TELEGRAM_WEBHOOK_SECRET, timeoutMilliseconds: 55_000, onTimeout: "return" });
  return cb(req);
}
