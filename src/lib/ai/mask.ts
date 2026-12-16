import "server-only";
import { sql } from "../db";
import { decrypt } from "../crypto";

/**
 * Privacy layer between our database and the AI provider.
 * Names of people and counterparties, card/account numbers, phones and tax IDs
 * are replaced with placeholders BEFORE anything is sent to Claude, and swapped
 * back only on our server. The AI provider never sees the real values.
 */
export class Masker {
  private toToken = new Map<string, string>();
  private toReal = new Map<string, string>();
  private counters: Record<string, number> = {};
  private known: { value: string; kind: string }[] = [];

  static async create() {
    const m = new Masker();
    const cps = await sql`
      SELECT DISTINCT counterparty_enc FROM ledger WHERE counterparty_enc IS NOT NULL
      UNION SELECT DISTINCT counterparty_enc FROM expense_requests WHERE counterparty_enc IS NOT NULL`;
    const names = new Set<string>();
    for (const r of cps) names.add(decrypt(r.counterparty_enc));
    const users = await sql`SELECT full_name_enc FROM users`;
    for (const u of users) m.known.push({ value: decrypt(u.full_name_enc), kind: "XODIM" });
    for (const n of names) if (n) m.known.push({ value: n, kind: "KONTRAGENT" });
    // longest first so "Sharq Print MChJ" wins over "Sharq Print"
    m.known.sort((a, b) => b.value.length - a.value.length);
    return m;
  }

  private token(real: string, kind: string) {
    const existing = this.toToken.get(real);
    if (existing) return existing;
    this.counters[kind] = (this.counters[kind] ?? 0) + 1;
    const tok = `[${kind}_${this.counters[kind]}]`;
    this.toToken.set(real, tok);
    this.toReal.set(tok, real);
    return tok;
  }

  mask(text: string): string {
    let out = text;
    for (const k of this.known) {
      if (k.value.length < 3) continue;
      const re = new RegExp(k.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      out = out.replace(re, () => this.token(k.value, k.kind));
    }
    out = out
      .replace(/\b(?:\d[ -]?){15}\d\b/g, (m) => this.token(m, "KARTA")) // 16-digit cards
      .replace(/\b\d{20}\b/g, (m) => this.token(m, "HISOB")) // 20-digit bank accounts
      .replace(/(?:\+?998)[\s-]?\(?\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/g, (m) => this.token(m, "TEL"))
      .replace(/\b(STIR|INN|ИНН|ПИНФЛ|JShShIR)\s*:?\s*\d{9,14}\b/gi, (m) => this.token(m, "STIR"));
    return out;
  }

  maskJson(v: unknown): string {
    return this.mask(JSON.stringify(v));
  }

  unmask(text: string): string {
    return text.replace(/\[(KONTRAGENT|XODIM|KARTA|HISOB|TEL|STIR)_\d+\]/g, (tok) => this.toReal.get(tok) ?? tok);
  }

  /** Unmask recursively inside tool inputs coming back from the model. */
  unmaskDeep<T>(v: T): T {
    const s = JSON.stringify(v).replace(/\[(KONTRAGENT|XODIM|KARTA|HISOB|TEL|STIR)_\d+\]/g, (tok) => {
      const real = this.toReal.get(tok);
      return real ? JSON.stringify(real).slice(1, -1) : tok;
    });
    return JSON.parse(s) as T;
  }

  get maskedCount() {
    return this.toToken.size;
  }
}
