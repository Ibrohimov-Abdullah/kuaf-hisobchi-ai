import "server-only";
import Papa from "papaparse";
import ExcelJS from "exceljs";
import type { StatementRow } from "./ai/features";

/**
 * Reads bank statements exported by Uzbek banks (CSV or XLSX).
 * Recognises Uzbek / Russian / English column names, either one signed amount
 * column or separate debit/credit (kirim/chiqim) columns.
 */
const COLS = {
  date: ["sana", "дата", "date", "to'lov sanasi", "дата операции", "operatsiya sanasi"],
  amount: ["summa", "сумма", "amount"],
  credit: ["kirim", "кредит", "credit", "приход", "поступление", "tushum"],
  debit: ["chiqim", "дебет", "debit", "расход", "списание"],
  text: ["izoh", "to'lov maqsadi", "назначение платежа", "назначение", "description", "details", "maqsad", "tavsif"],
  party: ["kontragent", "контрагент", "counterparty", "to'lovchi", "qabul qiluvchi", "плательщик", "получатель", "nomi"],
};

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase().replace(/[‘’`ʻʼ]/g, "'");

function findCol(headers: string[], names: string[]) {
  return headers.findIndex((h) => typeof h === "string" && names.some((n) => h === n || h.includes(n)));
}

function toNumber(v: unknown): number {
  if (typeof v === "number") return v;
  const s = String(v ?? "").replace(/\s| /g, "").replace(/so'm|сум|uzs/gi, "");
  if (!s) return 0;
  // "1 234 567,89" or "1,234,567.89"
  const cleaned = /,\d{1,2}$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  return Number(cleaned) || 0;
}

function toDate(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return new Date().toISOString().slice(0, 10);
}

async function readTable(name: string, buf: Buffer): Promise<unknown[][]> {
  if (/\.xlsx$/i.test(name)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    const out: unknown[][] = [];
    ws.eachRow((row) => {
      const vals = (row.values as unknown[]).slice(1).map((c) => (c && typeof c === "object" && "result" in (c as object) ? (c as { result: unknown }).result : c));
      out.push(vals);
    });
    return out;
  }
  const text = buf.toString("utf8").replace(/^﻿/, "");
  const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true, delimiter: "" });
  return parsed.data;
}

export async function parseStatement(name: string, buf: Buffer): Promise<StatementRow[]> {
  const table = await readTable(name, buf);
  // header = first row that has a date-like and an amount-like column name
  const hIdx = table.findIndex((r) => {
    const h = r.map(norm);
    return findCol(h, COLS.date) >= 0 && (findCol(h, COLS.amount) >= 0 || findCol(h, COLS.credit) >= 0 || findCol(h, COLS.debit) >= 0);
  });
  if (hIdx < 0) return [];
  const headers = table[hIdx].map(norm);
  const c = {
    date: findCol(headers, COLS.date),
    amount: findCol(headers, COLS.amount),
    credit: findCol(headers, COLS.credit),
    debit: findCol(headers, COLS.debit),
    text: findCol(headers, COLS.text),
    party: findCol(headers, COLS.party),
  };
  const rows: StatementRow[] = [];
  for (const r of table.slice(hIdx + 1)) {
    let amount = 0;
    if (c.credit >= 0 || c.debit >= 0) {
      amount = toNumber(c.credit >= 0 ? r[c.credit] : 0) - toNumber(c.debit >= 0 ? r[c.debit] : 0);
    } else if (c.amount >= 0) {
      amount = toNumber(r[c.amount]);
    }
    if (!amount) continue;
    const text = [c.party >= 0 ? r[c.party] : "", c.text >= 0 ? r[c.text] : ""].map((x) => String(x ?? "").trim()).filter(Boolean).join(" — ");
    rows.push({ i: rows.length, date: toDate(r[c.date]), amount: Math.round(amount), text: text.slice(0, 300) });
  }
  return rows;
}
