// Usage: pnpm db:migrate | pnpm db:seed | pnpm demo:tamper | pnpm demo:restore
import { migrate, seedDemo } from "../src/lib/seed";
import { sql } from "../src/lib/db";

const cmd = process.argv[2];

async function main() {
  if (cmd === "migrate") {
    await migrate();
    console.log("✓ schema up to date");
  } else if (cmd === "seed") {
    const r = await seedDemo();
    const [c] = await sql`SELECT COUNT(*)::int AS n FROM ledger`;
    console.log(`✓ demo data loaded: ${c.n} ledger rows, users: ${r.users.join(", ")}`);
  } else if (cmd === "tamper") {
    // Simulates an insider editing the database directly (bypassing the app):
    // changes the amount of one old expense. The hash chain will expose it.
    const [row] = await sql`SELECT id, amount FROM ledger WHERE kind='expense' AND category='Kompyuterlar' ORDER BY id LIMIT 1`;
    await sql`UPDATE ledger SET amount = amount - 10000000 WHERE id = ${row.id}`;
    console.log(`⚠ tampered ledger row #${row.id}: ${row.amount} -> ${Number(row.amount) - 10_000_000} (direct SQL, no app)`);
  } else if (cmd === "restore") {
    const [row] = await sql`SELECT id FROM ledger WHERE kind='expense' AND category='Kompyuterlar' ORDER BY id LIMIT 1`;
    await sql`UPDATE ledger SET amount = amount + 10000000 WHERE id = ${row.id}`;
    console.log(`✓ restored ledger row #${row.id}`);
  } else {
    console.log("commands: migrate | seed | tamper | restore");
  }
  await sql.end();
}
main().catch(async (e) => {
  console.error(e);
  await sql.end();
  process.exit(1);
});
