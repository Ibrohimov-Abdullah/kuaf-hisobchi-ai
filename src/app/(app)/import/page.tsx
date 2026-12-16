"use client";
import { useState } from "react";
import { FileSpreadsheet, Upload, Sparkles, Download, ShieldCheck } from "lucide-react";
import { useApp, api } from "@/components/app-context";
import { Card, Button, Money, Badge, ErrorNote, cn } from "@/components/ui";

interface Row {
  i: number; date: string; amount: number; text: string;
  ai: { direction: "income" | "expense"; source_id: number | null; fund_id: number | null; category: string; counterparty: string; confidence: number; reason: string } | null;
}

export default function ImportPage() {
  const { t, lang, me } = useApp();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [sel, setSel] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [masked, setMasked] = useState(0);

  const upload = async (f?: File) => {
    if (!f) return;
    setLoading(true);
    setError(null);
    setDone(null);
    const fd = new FormData();
    fd.append("file", f);
    try {
      const r = await api<{ rows: Row[]; masked: number }>("/api/ai/statement", { form: fd });
      setRows(r.rows);
      setMasked(r.masked);
      setSel(Object.fromEntries(r.rows.map((x) => [x.i, (x.ai?.confidence ?? 0) >= 0.7])));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const setAi = (i: number, patch: Partial<NonNullable<Row["ai"]>>) =>
    setRows((rs) => rs!.map((r) => (r.i === i && r.ai ? { ...r, ai: { ...r.ai, ...patch } } : r)));

  const commit = async () => {
    setSaving(true);
    setError(null);
    try {
      const chosen = rows!.filter((r) => sel[r.i] && r.ai).map((r) => ({
        date: r.date, amount: Math.abs(r.amount), direction: r.ai!.direction, source_id: r.ai!.source_id, fund_id: r.ai!.fund_id,
        counterparty: r.ai!.counterparty, description: r.text.slice(0, 500), category: r.ai!.category,
      }));
      const res = await api<{ income: number; expense: number }>("/api/import", { body: { rows: chosen } });
      setDone(`✅ Import qilindi: ${res.income} ta daromad, ${res.expense} ta xarajat. Barchasi hash-zanjirga yozildi.`);
      setRows(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fade-up mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("nav_import")}</h1>
        <p className="text-[14px] text-muted">Bank ko&apos;chirmasini (Excel/CSV) yuklang — AI har bir qatorni manba yoki budjetga ajratadi, siz tekshirib tasdiqlaysiz.</p>
      </div>

      {!rows && (
        <Card>
          <label className={cn("flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition", loading ? "border-brand-500 bg-brand-50" : "border-line hover:border-brand-500 hover:bg-brand-50/40")}>
            {loading ? (
              <>
                <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-brand-100 border-t-brand-700" />
                <div className="mt-3 font-semibold">AI qatorlarni tahlil qilyapti…</div>
              </>
            ) : (
              <>
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-700 text-white"><Upload size={24} /></div>
                <div className="mt-3 font-semibold">{t("upload")}: .xlsx yoki .csv</div>
                <div className="mt-1 text-[13px] text-muted">Ustunlar: Sana, Kontragent, To&apos;lov maqsadi, Kirim/Chiqim (UZ/RU/EN)</div>
              </>
            )}
            <input type="file" accept=".csv,.xlsx" className="hidden" disabled={loading} onChange={(e) => upload(e.target.files?.[0])} />
          </label>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <a href="/demo/bank-kochirma-dekabr.csv" download className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-700 hover:underline"><Download size={14} /> Namuna ko&apos;chirma (demo)</a>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-muted"><ShieldCheck size={13} className="text-emerald-600" /> Kontragent nomlari AI ga yashirin holda yuboriladi</span>
          </div>
          {done && <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-[14px] text-emerald-800">{done}</div>}
          <div className="mt-3"><ErrorNote error={error} /></div>
        </Card>
      )}

      {rows && (
        <Card
          title={<span className="flex items-center gap-2"><Sparkles size={16} className="text-brand-700" /> AI tahlili: {rows.length} qator</span>}
          action={<Badge tone="green"><ShieldCheck size={12} /> {masked} ta nom yashirildi</Badge>}
        >
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[820px] text-[13.5px]">
              <thead>
                <tr className="border-b border-line text-left text-[12px] uppercase tracking-wide text-muted">
                  <th className="w-10 px-5 py-2" />
                  <th className="py-2 font-medium">{t("description")}</th>
                  <th className="py-2 text-right font-medium">{t("amount")}</th>
                  <th className="py-2 pl-4 font-medium">AI: {t("source")} / {t("fund")}</th>
                  <th className="px-5 py-2 font-medium">{t("confidence")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.i} className={cn("border-b border-line/70", !sel[r.i] && "opacity-60")}>
                    <td className="px-5 py-2.5"><input type="checkbox" className="h-4 w-4 accent-teal-700" checked={!!sel[r.i]} onChange={(e) => setSel({ ...sel, [r.i]: e.target.checked })} /></td>
                    <td className="max-w-80 py-2.5">
                      <div className="truncate font-medium">{r.ai?.counterparty || r.text}</div>
                      <div className="truncate text-[12px] text-muted">{r.date} · {r.text}</div>
                    </td>
                    <td className={cn("py-2.5 text-right font-semibold", r.amount > 0 ? "text-brand-700" : "text-ink")}>
                      {r.amount > 0 ? "+" : "−"}<Money value={Math.abs(r.amount)} lang={lang} />
                    </td>
                    <td className="py-2.5 pl-4">
                      {r.ai && (r.ai.direction === "income" ? (
                        <select className="input py-1.5 text-[13px]" value={r.ai.source_id ?? ""} onChange={(e) => setAi(r.i, { source_id: Number(e.target.value) })}>
                          {me.sources.map((s) => <option key={s.id} value={s.id}>↓ {s.name}</option>)}
                        </select>
                      ) : (
                        <select className="input py-1.5 text-[13px]" value={r.ai.fund_id ?? ""} onChange={(e) => setAi(r.i, { fund_id: Number(e.target.value) })}>
                          {me.funds.map((f) => <option key={f.id} value={f.id}>↑ {f.name}</option>)}
                        </select>
                      ))}
                      {r.ai && <div className="mt-0.5 text-[11.5px] text-muted">{r.ai.category} · {r.ai.reason}</div>}
                    </td>
                    <td className="px-5 py-2.5">
                      {r.ai && <Badge tone={r.ai.confidence >= 0.85 ? "green" : r.ai.confidence >= 0.7 ? "amber" : "red"}>{Math.round(r.ai.confidence * 100)}%{r.ai.confidence < 0.7 && ` · ${t("needs_review")}`}</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ErrorNote error={error} />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setRows(null)}>{t("cancel")}</Button>
            <Button onClick={commit} loading={saving} disabled={!Object.values(sel).some(Boolean)}><FileSpreadsheet size={16} /> {t("import_commit")} ({Object.values(sel).filter(Boolean).length})</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
