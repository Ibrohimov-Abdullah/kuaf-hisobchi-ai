// Local development: runs the Telegram bot with long polling (no public HTTPS needed).
// In production the bot runs inside the web app via webhook (/api/telegram/webhook).
import { getBot } from "../src/lib/bot/bot";

async function main() {
  const bot = getBot();
  await bot.api.deleteWebhook();
  await bot.api.setMyCommands([
    { command: "start", description: "Bosh menyu" },
    { command: "help", description: "Yordam" },
    { command: "til", description: "Til / Тил / Язык" },
  ]);
  console.log("🤖 bot polling started");
  await bot.start({ allowed_updates: ["message", "callback_query"] });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
