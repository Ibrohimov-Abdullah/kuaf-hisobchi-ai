// Runs once when the server starts: makes sure the schema exists,
// and loads demo data into an empty database when SEED_DEMO=1 (Railway demo).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { migrate, seedDemo } = await import("./lib/seed");
  const { sql } = await import("./lib/db");
  try {
    await migrate();
    if (process.env.SEED_DEMO === "1") {
      const [u] = await sql`SELECT COUNT(*)::int AS n FROM users`;
      if (u.n === 0) {
        await seedDemo();
        console.log("[kuaf] demo data seeded");
      }
    }
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.APP_URL?.startsWith("https://")) {
      const { setupWebhook } = await import("./lib/bot/bot");
      await setupWebhook().catch((e) => console.error("[kuaf] webhook setup failed", e));
    }
  } catch (e) {
    console.error("[kuaf] startup failed", e);
  }
}
