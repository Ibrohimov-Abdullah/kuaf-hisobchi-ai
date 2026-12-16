import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { verifyLedger } from "@/lib/ledger";
import { verifyAudit, audit } from "@/lib/audit";
import { sql, num } from "@/lib/db";
import { decrypt } from "@/lib/crypto";

export const GET = handle(async () => {
  const u = await requireUser();
  const ledger = await verifyLedger();
  const auditRes = await verifyAudit();
  let broken = null;
  if (ledger.brokenAt) {
    const [r] = await sql`SELECT l.id, l.ts, l.kind, l.amount, l.description, f.name AS fund FROM ledger l LEFT JOIN funds f ON f.id=l.fund_id WHERE l.id=${ledger.brokenAt}`;
    broken = { id: num(r.id), ts: new Date(r.ts).toISOString(), kind: r.kind, amount: num(r.amount), description: r.description, fund: r.fund };
  }
  await audit(u.id, "security.verify", { ledger_ok: ledger.ok, audit_ok: auditRes.ok });
  const [sample] = await sql`SELECT id, counterparty_enc, hash, prev_hash FROM ledger WHERE counterparty_enc IS NOT NULL AND kind='expense' ORDER BY id DESC LIMIT 1`;
  const [usr] = await sql`SELECT password_hash, full_name_enc FROM users WHERE id=${u.id}`;
  return {
    ledger,
    audit: auditRes,
    broken,
    // What an attacker would see in a stolen database dump:
    sample: sample && {
      ledger_id: num(sample.id),
      counterparty_in_db: sample.counterparty_enc,
      counterparty_real: decrypt(sample.counterparty_enc),
      hash: sample.hash,
      prev_hash: sample.prev_hash,
      password_hash_in_db: usr.password_hash,
      name_in_db: usr.full_name_enc,
    },
  };
});
