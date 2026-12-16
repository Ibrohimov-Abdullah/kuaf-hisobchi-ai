/**
 * Uzbek Latin -> Uzbek Cyrillic transliteration (O'zbek lotin -> Ўзбек кирилл).
 * Used by the website (whole-page conversion when the user picks "Ўзбекча") and by the Telegram bot.
 * Technical tokens (AES-256, 2FA, emails, URLs, hashes, acronyms like AI/PDF) are left in Latin.
 */

const APOS = "'ʻʼ‘’`";
const isApos = (c: string | undefined) => !!c && APOS.includes(c);
const VOWELS = "aeiouAEIOUўЎ";

const KEEP = new Set([
  "AI", "PDF", "CSV", "XLSX", "HMAC", "SHA", "AES", "GCM", "JWT", "RBAC", "TOTP", "UZS", "API", "CSP", "HSTS", "OTP", "QR",
  "PWA", "ID", "HTTPS", "HTTP", "TLS", "SQL", "PII", "OK", "UZ", "RU", "EN", "KPI", "IT", "USD", "SMS", "IP", "URL", "CEO", "LLM",
  "Claude", "Anthropic", "Opus", "Railway", "Docker", "PostgreSQL", "Postgres", "Next", "Excel", "Google", "Authenticator",
  "Email", "email", "Argon2id", "Kuaf",
]);

const SINGLE: Record<string, string> = {
  a: "а", b: "б", d: "д", f: "ф", g: "г", h: "ҳ", i: "и", j: "ж", k: "к", l: "л", m: "м", n: "н", o: "о", p: "п",
  q: "қ", r: "р", s: "с", t: "т", u: "у", v: "в", x: "х", y: "й", z: "з", c: "ц", w: "в", e: "е",
};

function caseLike(src: string, cyr: string) {
  if (src === src.toLowerCase()) return cyr;
  // "Sh" / "SH" / "O'" -> uppercase first letter
  return src.length > 1 && src[1] !== src[1].toUpperCase() ? cyr[0].toUpperCase() + cyr.slice(1) : cyr.toUpperCase();
}

// Russian loanwords whose Cyrillic spelling differs from letter-by-letter conversion
const STEMS: [string, string][] = [["budjet", "бюджет"], ["sentabr", "сентябр"], ["oktabr", "октябр"], ["noyabr", "ноябр"], ["aksiya", "акция"]];

function word(w: string): string {
  if (KEEP.has(w)) return w;
  const lw = w.toLowerCase();
  for (const [lat, cyr] of STEMS) {
    if (lw.startsWith(lat)) {
      const head = w[0] === w[0].toUpperCase() ? cyr[0].toUpperCase() + cyr.slice(1) : cyr;
      return head + word(w.slice(lat.length));
    }
  }
  let out = "";
  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    const lc = c.toLowerCase();
    const next = w[i + 1];
    const nl = next?.toLowerCase();
    const prev = out.slice(-1);

    if ((lc === "o" || lc === "g") && isApos(next)) {
      out += caseLike(c, lc === "o" ? "ў" : "ғ");
      i++;
      continue;
    }
    if (lc === "s" && nl === "h") { out += caseLike(c + next, "ш"); i++; continue; }
    if (lc === "c" && nl === "h") { out += caseLike(c + next, "ч"); i++; continue; }
    if (lc === "y" && nl && "aoue".includes(nl) && !isApos(w[i + 2])) {
      const map: Record<string, string> = { a: "я", o: "ё", u: "ю", e: "е" };
      out += caseLike(c + next, map[nl]);
      i++;
      continue;
    }
    if (lc === "e") {
      const atStart = out.length === 0 || !/[\p{L}]/u.test(prev);
      out += caseLike(c, atStart || VOWELS.includes(prev) || "аоуэиўАОУЭИЎ".includes(prev) ? "э" : "е");
      continue;
    }
    if (isApos(c)) {
      // tutuq belgisi between letters: ma'lumot -> маълумот
      out += i > 0 && next && /\p{L}/u.test(next) ? "ъ" : c;
      continue;
    }
    const m = SINGLE[lc];
    out += m ? caseLike(c, m) : c;
  }
  return out;
}

/** Transliterate a piece of text. Idempotent: Cyrillic text passes through unchanged. */
export function toCyrillic(text: string): string {
  if (!/[A-Za-z]/.test(text)) return text;
  return text.replace(/\S+/g, (chunk) => {
    if (!/[A-Za-z]/.test(chunk)) return chunk;
    if (/@|:\/\/|www\.|\.(uz|com|app|ai|org|net|me)\b|\/api\/|^#?[0-9a-f]{8,}/i.test(chunk)) return chunk;
    if (/\d/.test(chunk) && /[A-Za-z]/.test(chunk.replace(/^[\d\s.,%+\-−()]+|[\s.,%)]+$/g, "")) && /[A-Za-z]\d|\d[A-Za-z]/.test(chunk)) return chunk;
    return chunk.replace(/\{[^}]*\}|[A-Za-z][A-Za-z'ʻʼ‘’`]*/g, (w) => {
      if (w.startsWith("{")) return w; // {placeholder}
      // trailing apostrophe that is a closing quote, not o'/g'
      const m = w.match(/^(.*?)([’'`]+)$/);
      if (m && !/[oOgG]$/.test(m[1])) return word(m[1]) + m[2];
      return word(w);
    });
  });
}

/** Same as toCyrillic but leaves HTML tags and entities (Telegram parse_mode HTML) untouched. */
export function toCyrillicHtml(html: string): string {
  return html
    .split(/(<[^>]+>|&[a-zA-Z]+;|&#\d+;)/)
    .map((part) => (part.startsWith("<") || part.startsWith("&") ? part : toCyrillic(part)))
    .join("");
}
