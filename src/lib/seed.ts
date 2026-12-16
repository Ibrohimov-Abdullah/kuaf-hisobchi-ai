import "server-only";
import { sql } from "./db";
import { SCHEMA_SQL } from "./schema";
import { encrypt } from "./crypto";
import { hashPassword } from "./auth";
import { recordIncome, appendLedger } from "./ledger";
import { audit } from "./audit";
import { checkAnomalies } from "./finance";
import { decrypt } from "./crypto";

/**
 * Demo accounts (test values for this hackathon app only).
 * Login: direktor@kuaf.uz | buxgalter@kuaf.uz | tadbir@kuaf.uz  — password: Kuaf2026!demo
 */
export const DEMO_PASSWORD = "Kuaf2026!demo";

export async function migrate() {
  await sql.unsafe(SCHEMA_SQL);
}

export async function resetDb() {
  await sql.unsafe(`DROP TABLE IF EXISTS ai_actions, link_tokens, audit_log, expense_requests, ledger, users, allocation_rules, funds, sources CASCADE`);
  await migrate();
}

// Deterministic pseudo-random so the demo looks the same every time
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** Tashkent local date -> Date */
function at(y: number, m: number, d: number, h = 11, min = 0) {
  return new Date(Date.UTC(y, m - 1, d, h - 5, min));
}

export async function seedDemo() {
  await resetDb();
  const rand = rng(2026);

  // --- Income sources (exactly the example from the task) ---
  const sources = [
    { name: "Asosiy faoliyat", color: "#0f766e", description: "Kontrakt to'lovlari, asosiy xizmatlar" },
    { name: "Qo'shimcha xizmatlar", color: "#2563eb", description: "Kurslar, sertifikatlar, konsalting" },
    { name: "Ijara faoliyati", color: "#d97706", description: "Bino va zallarni ijaraga berish" },
  ];
  const srcIds: number[] = [];
  for (const s of sources) {
    const [r] = await sql`INSERT INTO sources (name, color, description) VALUES (${s.name}, ${s.color}, ${s.description}) RETURNING id`;
    srcIds.push(r.id);
  }

  // --- Funds (internal budgets) ---
  const funds = [
    { name: "Ish haqi", color: "#0f766e", plan: 410_000_000, reserve: 10 },
    { name: "O'quv jarayoni", color: "#7c3aed", plan: 70_000_000, reserve: 10 },
    { name: "Tadbirlar", color: "#db2777", plan: 40_000_000, reserve: 15 },
    { name: "Xo'jalik va kommunal", color: "#ea580c", plan: 75_000_000, reserve: 10 },
    { name: "Rivojlantirish va IT", color: "#2563eb", plan: 65_000_000, reserve: 10 },
    { name: "Marketing", color: "#ca8a04", plan: 30_000_000, reserve: 10 },
    { name: "Zaxira fondi", color: "#475569", plan: 0, reserve: 0 },
  ];
  const fundIds: number[] = [];
  for (const f of funds) {
    const [r] = await sql`INSERT INTO funds (name, color, monthly_plan, min_reserve_pct)
      VALUES (${f.name}, ${f.color}, ${f.plan}, ${f.reserve}) RETURNING id`;
    fundIds.push(r.id);
  }
  const F = Object.fromEntries(funds.map((f, i) => [f.name, fundIds[i]]));

  // --- Allocation rules: how each source is split (sums to 100%) ---
  const rules: [number, string, number][] = [
    [0, "Ish haqi", 55], [0, "O'quv jarayoni", 10], [0, "Xo'jalik va kommunal", 9], [0, "Rivojlantirish va IT", 8],
    [0, "Tadbirlar", 4], [0, "Marketing", 4], [0, "Zaxira fondi", 10],
    [1, "Ish haqi", 30], [1, "Tadbirlar", 25], [1, "Marketing", 20], [1, "Rivojlantirish va IT", 15], [1, "Zaxira fondi", 10],
    [2, "Xo'jalik va kommunal", 60], [2, "Tadbirlar", 20], [2, "Zaxira fondi", 20],
  ];
  for (const [si, fname, pct] of rules) {
    await sql`INSERT INTO allocation_rules (source_id, fund_id, percent) VALUES (${srcIds[si]}, ${F[fname]}, ${pct})`;
  }

  // --- Users ---
  const pw = await hashPassword(DEMO_PASSWORD);
  const users = [
    { email: "direktor@kuaf.uz", name: "Jasur Abdullayev", role: "director", fund: null },
    { email: "buxgalter@kuaf.uz", name: "Dilnoza Karimova", role: "accountant", fund: null },
    { email: "tadbir@kuaf.uz", name: "Sardor Rahimov", role: "head", fund: F["Tadbirlar"] },
  ];
  const uid: Record<string, number> = {};
  for (const u of users) {
    const [r] = await sql`INSERT INTO users (email, full_name_enc, password_hash, role, fund_id)
      VALUES (${u.email}, ${encrypt(u.name)}, ${pw}, ${u.role}, ${u.fund}) RETURNING id`;
    uid[u.role] = r.id;
  }

  // --- Expense catalogue per fund: [category, counterparty, min, max] ---
  const catalogue: Record<string, [string, string, number, number][]> = {
    "Ish haqi": [["Ish haqi", "Xodimlar (ish haqi vedomosti)", 360_000_000, 395_000_000]],
    "O'quv jarayoni": [
      ["O'quv materiallari", "Sharq Print MChJ", 8_000_000, 18_000_000],
      ["Laboratoriya jihozlari", "TexnoLab Servis MChJ", 15_000_000, 30_000_000],
      ["Kitoblar", "Ilm Ziyo Kitob MChJ", 5_000_000, 12_000_000],
    ],
    "Tadbirlar": [
      ["Ovqatlanish", "Oq Yo'l Catering MChJ", 6_000_000, 12_000_000],
      ["Zal va bezak", "Bayram Dekor MChJ", 4_000_000, 9_000_000],
      ["Sovg'alar", "Sovg'a Olami MChJ", 3_000_000, 7_000_000],
    ],
    "Xo'jalik va kommunal": [
      ["Kommunal to'lovlar", "Baraka Kommunal Xizmat", 22_000_000, 30_000_000],
      ["Tozalash", "Nur Servis MChJ", 8_000_000, 11_000_000],
      ["Ta'mirlash", "Usta Qurilish MChJ", 10_000_000, 25_000_000],
    ],
    "Rivojlantirish va IT": [
      ["Kompyuterlar", "TexnoMarkaz MChJ", 18_000_000, 35_000_000],
      ["Dasturiy ta'minot", "Raqamli Yechim MChJ", 6_000_000, 12_000_000],
      ["Internet", "TezNet Provayder", 3_500_000, 4_500_000],
    ],
    "Marketing": [
      ["Reklama", "Media Bozor MChJ", 6_000_000, 14_000_000],
      ["Bosma mahsulot", "Sharq Print MChJ", 2_000_000, 5_000_000],
    ],
  };
  const round = (n: number) => Math.round(n / 50_000) * 50_000;
  const pick = (min: number, max: number) => round(min + (max - min) * rand());

  async function expense(ts: Date, fund: string, cat: string, who: string, amount: number, desc: string) {
    await sql.begin(async (tx) => {
      const lid = await appendLedger(tx as never, {
        ts, kind: "expense", amount, fund_id: F[fund], counterparty: who, description: desc, category: cat, created_by: uid.accountant,
      });
      const requester = fund === "Tadbirlar" ? uid.head : uid.accountant;
      await tx`INSERT INTO expense_requests (fund_id, amount, counterparty_enc, description, category, status, requested_by,
          decided_by, decided_at, ledger_id, created_at, via)
        VALUES (${F[fund]}, ${amount}, ${encrypt(who)}, ${desc}, ${cat}, 'approved', ${requester}, ${uid.director},
          ${ts}, ${lid}, ${new Date(ts.getTime() - 3600_000)}, 'web')`;
    });
  }

  // --- 3 months of history: Oct, Nov, Dec (up to the 15th) 2026 ---
  const months: { y: number; m: number; main: number; extra: number; rent: number; lastDay: number }[] = [
    { y: 2026, m: 10, main: 680_000_000, extra: 44_000_000, rent: 20_000_000, lastDay: 31 },
    { y: 2026, m: 11, main: 715_000_000, extra: 52_000_000, rent: 20_000_000, lastDay: 30 },
    { y: 2026, m: 12, main: 700_000_000, extra: 50_000_000, rent: 20_000_000, lastDay: 15 },
  ];

  for (const mo of months) {
    // Income: main activity arrives in 4 tranches, extra services in 3, rent once
    const mainParts = [0.4, 0.3, 0.2, 0.1].map((p) => round(mo.main * p));
    mainParts[3] = mo.main - mainParts[0] - mainParts[1] - mainParts[2];
    const mainDays = [2, 5, 9, 14];
    const extraParts = [0.5, 0.3, 0.2].map((p) => round(mo.extra * p));
    extraParts[2] = mo.extra - extraParts[0] - extraParts[1];
    const incomes: { d: number; s: number; amount: number; who: string; desc: string }[] = [
      ...mainParts.map((a, i) => ({ d: mainDays[i], s: 0, amount: a, who: "Talabalar kontrakt to'lovlari", desc: `Kontrakt to'lovlari, ${i + 1}-tushum` })),
      ...extraParts.map((a, i) => ({ d: [4, 10, 13][i], s: 1, amount: a, who: "Kurs tinglovchilari", desc: `Qo'shimcha kurslar, ${i + 1}-tushum` })),
      { d: 3, s: 2, amount: mo.rent, who: "Ijarachi: Bilim Markazi MChJ", desc: "Oylik ijara to'lovi" },
    ];
    incomes.sort((a, b) => a.d - b.d);
    for (const inc of incomes) {
      await sql.begin(async (tx) => {
        await recordIncome(tx as never, {
          ts: at(mo.y, mo.m, inc.d, 10), source_id: srcIds[inc.s], amount: inc.amount,
          counterparty: inc.who, description: inc.desc, created_by: uid.accountant,
        });
      });
    }

    // Expenses
    const isDec = mo.m === 12;
    if (!isDec || mo.lastDay >= 10) {
      // salaries on the 10th
      const [cat, who, min, max] = catalogue["Ish haqi"][0];
      await expense(at(mo.y, mo.m, 10, 15), "Ish haqi", cat, who, pick(min, max), "Oylik ish haqi to'lovi");
    }
    for (const [fund, items] of Object.entries(catalogue)) {
      if (fund === "Ish haqi") continue;
      for (const [cat, who, min, max] of items) {
        const day = isDec ? 3 + Math.floor(rand() * 10) : 3 + Math.floor(rand() * 24);
        await expense(at(mo.y, mo.m, day, 14), fund, cat, who, pick(min, max), `${cat} — ${mo.m}-oy`);
      }
    }
    if (!isDec) {
      // events every month
      await expense(at(mo.y, mo.m, 25, 16), "Tadbirlar", "Ovqatlanish", "Oq Yo'l Catering MChJ", pick(5_000_000, 8_000_000),
        mo.m === 10 ? "Ustozlar kuni tadbiri" : "Talabalar forumi");
    }
  }

  // --- A suspicious duplicate payment in December (for the anomaly demo) ---
  await expense(at(2026, 12, 12, 10), "Xo'jalik va kommunal", "Tozalash", "Nur Servis MChJ", 9_800_000, "Tozalash xizmati — dekabr");
  await expense(at(2026, 12, 14, 17), "Xo'jalik va kommunal", "Tozalash", "Nur Servis MChJ", 9_800_000, "Tozalash xizmati — dekabr (qayta)");
  // the system flagged it at the time, but it was approved anyway
  await sql`UPDATE expense_requests SET flags = ${sql.json([{ code: "possible_duplicate", level: "danger", data: { date: "2026-12-12" } }] as never)}
    WHERE description = 'Tozalash xizmati — dekabr (qayta)'`;

  // --- Pending requests waiting for the director (live demo) ---
  // The exact scenario from the task: a 25 mln event
  await sql`INSERT INTO expense_requests (fund_id, amount, counterparty_enc, description, category, status, requested_by, via, flags, created_at)
    VALUES (${F["Tadbirlar"]}, 25000000, ${encrypt("Bayram Dekor MChJ")}, 'Yangi yil bayrami tadbiri (zal, bezak, konsert)', 'Zal va bezak',
      'pending', ${uid.head}, 'telegram', ${sql.json([])}, ${at(2026, 12, 16, 9, 20)})`;
  await sql`INSERT INTO expense_requests (fund_id, amount, counterparty_enc, description, category, status, requested_by, via, flags, created_at)
    VALUES (${F["Rivojlantirish va IT"]}, 96000000, ${encrypt("TexnoMarkaz MChJ")}, '12 ta yangi kompyuter (kompyuter xonasi)', 'Kompyuterlar',
      'pending', ${uid.accountant}, 'web', ${sql.json([])}, ${at(2026, 12, 16, 9, 45)})`;

  // Pre-compute anomaly flags for pending requests
  const pending = await sql`SELECT id, fund_id, amount, counterparty_enc FROM expense_requests WHERE status='pending'`;
  for (const p of pending) {
    const flags = await checkAnomalies({ fund_id: p.fund_id, amount: Number(p.amount), counterparty: decrypt(p.counterparty_enc), excludeRequestId: p.id });
    await sql`UPDATE expense_requests SET flags = ${sql.json(flags as never)} WHERE id = ${p.id}`;
  }

  await audit(uid.director, "system.seed", { note: "Demo ma'lumotlar yuklandi" }, "system");
  return { users: users.map((u) => u.email) };
}
