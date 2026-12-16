import { loadUser } from "../src/lib/auth";
import { chat } from "../src/lib/ai/chat";
import { planCheck } from "../src/lib/ai/features";
import { sql } from "../src/lib/db";

async function main() {
  const u = (await loadUser(1))!;
  const t0 = Date.now();
  const r = await chat(u, [{ role: "user", content: "Nur Servis MChJ ga dekabrda qancha to'landi va bu qaysi manbalardan moliyalashtirildi? Shubhali narsa bormi?" }]);
  console.log(`--- chat (${Date.now() - t0} ms) tools=${r.tools_used.join(",")} masked=${r.masked}\n${r.answer}`);
  const t1 = Date.now();
  const p = await planCheck(u, { fund_id: 3, amount: 25_000_000, purpose: "Yangi yil bayrami", lang: "uz" });
  console.log(`--- plan (${Date.now() - t1} ms)\n${p.advice}`);
  await sql.end();
}
main().catch(async (e) => { console.error(e); await sql.end(); process.exit(1); });
