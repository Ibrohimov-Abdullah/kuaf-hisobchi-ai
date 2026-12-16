"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, ArrowDownToLine, Sparkles, ChevronRight, RefreshCw, TrendingUp, TrendingDown } from "lucide-react";
import { useApp, api } from "@/components/app-context";
import { Card, Button, Money, Modal, ErrorNote, Empty, useAsync, Skeleton, Markdown } from "@/components/ui";
import { fmtDate } from "@/lib/i18n";

interface SourceRow { id: number; name: string; color: string; income_period: number; income_total: number; spent_total: number; spent_period: number; remaining: number }
interface Overview { sources: SourceRow[]; trend: { ym: string; income: number; expense: number }[] }

interface Inc {
  id: number; ts: string; amount: number; source_id: number; source_name: string; color: string; counterparty: string; description: string;
  splits: { fund: string; amount: number; color: string }[];
}

export default function IncomePage() {
  const { t, lang, month } = useApp();
  const [open, setOpen] = useState(false);
  const list = useAsync(() => api<Inc[]>(`/api/income?month=${month}`), [month]);
  const ov = useAsync(() => api<Overview>(`/api/overview?month=${month}`), [month]);
  const total = (list.data ?? []).reduce((s, i) => s + i.amount, 0);
  const [yy, mm] = month.split("-").map(Number);
  const prevYm = new Date(Date.UTC(yy, mm - 2, 1)).toISOString().slice(0, 7);
  const prevIncome = ov.data?.trend.find((x) => x.ym === prevYm)?.income ?? 0;
  const change = prevIncome > 0 ? Math.round(((total - prevIncome) / prevIncome) * 100) : null;

  return (
    <div className="fade-up mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("nav_income")}</h1>
          <p className="flex flex-wrap items-center gap-2 text-[14px] text-muted">
            Shu oy jami: <Money value={total} lang={lang} className="font-semibold text-ink" />
            {change !== null && (
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold ${change >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                {change >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />} {change > 0 ? "+" : ""}{change}% o&apos;tgan oyga nisbatan
              </span>
            )}
          </p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus size={16} /> {t("add_income")}</Button>
      </div>

      <AiSummary />

      {ov.data && (
        <div className="grid gap-3 sm:grid-cols-3">
          {ov.data.sources.map((s) => {
            const share = total > 0 ? Math.round((s.income_period / total) * 100) : 0;
            const usedPct = s.income_total > 0 ? Math.min(100, Math.round((s.spent_total / s.income_total) * 100)) : 0;
            return (
              <div key={s.id} className="card p-4">
                <div className="flex items-center gap-2 text-[13px] font-medium"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.name}</div>
                <div className="mt-2 text-xl font-semibold tracking-tight"><Money value={s.income_period} lang={lang} short /></div>
                <div className="text-[12px] text-muted">oy daromadining {share}%</div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${usedPct}%`, background: s.color }} /></div>
                <div className="mt-1.5 flex justify-between text-[11.5px] text-muted">
                  <span>Sarflangan {usedPct}%</span>
                  <span>Qoldi <Money value={s.remaining} lang={lang} short className="font-medium text-ink" /></span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">Tushumlar ro&apos;yxati</h2>
        <span className="text-[12px] text-muted">Batafsil ko&apos;rish uchun bosing</span>
      </div>
      {list.loading ? <Skeleton className="h-64" /> : (list.data ?? []).length === 0 ? <Empty>{t("no_data")}</Empty> : (
        <div className="space-y-3">
          {list.data!.map((i) => (
            <Link key={i.id} href={`/income/${i.id}`} className="card block p-4 transition hover:border-brand-500 hover:shadow-md">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: i.color + "1a", color: i.color }}><ArrowDownToLine size={18} /></div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{i.source_name} <span className="text-[13px] font-normal text-muted">· {fmtDate(i.ts, lang)}</span></div>
                  <div className="truncate text-[13px] text-muted">{i.counterparty} — {i.description}</div>
                </div>
                <div className="text-lg font-semibold text-brand-700">+<Money value={i.amount} lang={lang} /></div>
                <ChevronRight size={18} className="text-slate-300" />
              </div>
              {i.splits.length > 0 && (
                <div className="mt-3">
                  <div className="flex h-2.5 overflow-hidden rounded-full">
                    {i.splits.map((s, k) => <div key={k} style={{ width: `${(s.amount / i.amount) * 100}%`, background: s.color }} title={s.fund} />)}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
                    {i.splits.map((s, k) => (
                      <span key={k} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.fund} <Money value={s.amount} lang={lang} short className="text-ink" /></span>
                    ))}
                  </div>
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
      <AddIncome open={open} onClose={() => setOpen(false)} onDone={() => { list.reload(); ov.reload(); }} />
    </div>
  );
}

function AiSummary() {
  const { lang, month, me } = useApp();
  const [nonce, setNonce] = useState(0);
  const sum = useAsync(() => (me.ai ? api<{ markdown: string }>(`/api/income/summary?month=${month}&lang=${lang}${nonce ? "&fresh=1" : ""}`) : Promise.resolve(null)), [month, lang, nonce]);
  if (!me.ai) return null;
  return (
    <div className="card overflow-hidden border-violet-200">
      <div className="flex items-center gap-2 border-b border-violet-100 bg-gradient-to-r from-violet-50 to-white px-5 py-3">
        <Sparkles size={16} className="text-violet-600" />
        <span className="text-[14px] font-semibold">AI xulosa — qisqacha</span>
        <button onClick={() => setNonce((n) => n + 1)} className="ml-auto rounded-lg p-1.5 text-muted hover:bg-white" aria-label="refresh"><RefreshCw size={14} /></button>
      </div>
      <div className="px-5 py-4 text-[14px]">
        {sum.loading ? (
          <div className="space-y-2"><Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-3/5" /></div>
        ) : sum.error ? <ErrorNote error={sum.error} /> : sum.data ? <Markdown text={sum.data.markdown} /> : null}
      </div>
    </div>
  );
}

function AddIncome({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { t, lang, me } = useApp();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });
  const [f, setF] = useState({ source_id: me.sources[0]?.id ?? 0, amount: "", date: today, counterparty: "", description: "" });
  const [preview, setPreview] = useState<{ fund_id: number; name: string; color: string; percent: number; amount: number }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = Number(f.amount || 0);

  useEffect(() => {
    if (!open || !amount) {
      setPreview([]);
      return;
    }
    const id = setTimeout(() => api<typeof preview>(`/api/income/preview?source_id=${f.source_id}&amount=${amount}`).then(setPreview).catch(() => {}), 200);
    return () => clearTimeout(id);
  }, [open, f.source_id, amount]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await api("/api/income", { body: { ...f, amount } });
      onDone();
      onClose();
      setF({ ...f, amount: "", counterparty: "", description: "" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t("add_income")}>
      <div className="space-y-4">
        <div>
          <label className="label">{t("source")}</label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {me.sources.map((s) => (
              <button key={s.id} onClick={() => setF({ ...f, source_id: s.id })} className={`rounded-xl border p-2.5 text-left text-[13px] font-medium transition ${f.source_id === s.id ? "border-brand-600 bg-brand-50 ring-2 ring-brand-100" : "border-line hover:bg-slate-50"}`}>
                <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">{t("amount")} (so&apos;m)</label>
            <input className="input num text-lg font-semibold" inputMode="numeric" value={amount ? amount.toLocaleString("ru-RU") : ""} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} placeholder="50 000 000" />
          </div>
          <div><label className="label">{t("date")}</label><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></div>
        </div>
        <div><label className="label">{t("counterparty")}</label><input className="input" value={f.counterparty} onChange={(e) => setF({ ...f, counterparty: e.target.value })} /></div>
        <div><label className="label">{t("description")}</label><input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        {preview.length > 0 && (
          <Card className="bg-slate-50" title={<span className="text-[13px]">⚡ {t("auto_split")}</span>}>
            <div className="space-y-1.5">
              {preview.map((p) => (
                <div key={p.fund_id} className="flex items-center gap-2 text-[13px]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                  <span className="flex-1">{p.name} <span className="text-muted">{p.percent}%</span></span>
                  <Money value={p.amount} lang={lang} className="font-semibold" />
                </div>
              ))}
            </div>
          </Card>
        )}
        <ErrorNote error={error} />
        <Button className="w-full" onClick={save} loading={saving} disabled={!amount}>{t("save")}</Button>
      </div>
    </Modal>
  );
}
