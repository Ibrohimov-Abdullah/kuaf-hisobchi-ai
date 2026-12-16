"use client";
import { useState } from "react";
import { Sparkles, Calculator, Printer, Wand2 } from "lucide-react";
import { useApp, api } from "@/components/app-context";
import { Card, Button, Money, Markdown, ErrorNote, Badge, cn } from "@/components/ui";

interface Sim {
  fund: { id: number; name: string }; amount: number; balance_before: number; balance_after: number; monthly_plan: number; spent_this_month: number;
  usage_after_pct: number; reserve_floor: number; runway_days_after: number | null; funded_by: { source: string; share_pct: number; part: number }[];
  possible: boolean; warnings: string[];
}

export default function ReportsPage() {
  const { t, me } = useApp();
  return (
    <div className="fade-up mx-auto max-w-6xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">{t("nav_reports")}</h1>
      <div className="grid gap-5 lg:grid-cols-2">
        <WhatIf />
        {me.user.role !== "head" && <BudgetDraft />}
      </div>
      {me.user.role !== "head" && <MonthlyReport />}
    </div>
  );
}

function WhatIf() {
  const { t, lang, me } = useApp();
  const [fund, setFund] = useState(me.funds.find((f) => f.name === "Tadbirlar")?.id ?? me.funds[0]?.id);
  const [amount, setAmount] = useState("25000000");
  const [purpose, setPurpose] = useState("Yangi yil bayrami");
  const [res, setRes] = useState<{ simulation: Sim; advice: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      setRes(await api("/api/ai/plan", { body: { fund_id: fund, amount: Number(amount), purpose } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  const s = res?.simulation;
  return (
    <Card title={<span className="flex items-center gap-2"><Calculator size={17} className="text-brand-700" /> {t("whatif")}</span>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">{t("fund")}</label>
          <select className="input" value={fund} onChange={(e) => setFund(Number(e.target.value))}>
            {me.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">{t("amount")}</label>
          <input className="input num font-semibold" inputMode="numeric" value={Number(amount || 0).toLocaleString("ru-RU")} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
        </div>
      </div>
      <div className="mt-3"><label className="label">Maqsad</label><input className="input" value={purpose} onChange={(e) => setPurpose(e.target.value)} /></div>
      <Button className="mt-4 w-full" onClick={run} loading={loading} disabled={!Number(amount)}><Sparkles size={16} /> {t("simulate")}</Button>
      <div className="mt-3"><ErrorNote error={error} /></div>
      {s && (
        <div className="fade-up mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2 text-[13px]">
            <div className="rounded-xl bg-slate-50 p-3"><div className="text-muted">{t("balance_before")}</div><div className="font-semibold"><Money value={s.balance_before} lang={lang} /></div></div>
            <div className={cn("rounded-xl p-3", s.balance_after < 0 ? "bg-rose-50" : "bg-slate-50")}><div className="text-muted">{t("balance_after")}</div><div className={cn("font-semibold", s.balance_after < 0 && "text-rose-700")}><Money value={s.balance_after} lang={lang} /></div></div>
            <div className={cn("rounded-xl p-3", s.usage_after_pct > 100 ? "bg-amber-50" : "bg-slate-50")}><div className="text-muted">{t("usage")}</div><div className="font-semibold">{s.usage_after_pct}%</div></div>
            <div className="rounded-xl bg-slate-50 p-3"><div className="text-muted">Yetadi</div><div className="font-semibold">{s.runway_days_after ?? "∞"} kun</div></div>
          </div>
          <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-3.5">
            <div className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-brand-700"><Sparkles size={13} /> AI maslahati</div>
            <Markdown text={res!.advice} />
          </div>
        </div>
      )}
    </Card>
  );
}

function BudgetDraft() {
  const { t, lang } = useApp();
  const [res, setRes] = useState<{ summary: string; expected_income: number; budgets: { fund_id: number; current_plan: number; proposed_plan: number; reason: string }[]; names: Record<number, string> } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      setRes(await api("/api/ai/budget", { body: {} }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  const total = res?.budgets.reduce((s, b) => s + b.proposed_plan, 0) ?? 0;
  return (
    <Card title={<span className="flex items-center gap-2"><Wand2 size={17} className="text-brand-700" /> {t("budget_draft")}</span>}>
      {!res ? (
        <div className="flex flex-col items-center py-8 text-center">
          <p className="max-w-sm text-[14px] text-muted">AI so&apos;nggi oylar daromadi va xarajatlarini tahlil qilib, keyingi oy uchun har bir budjet rejasini taklif qiladi.</p>
          <Button className="mt-4" onClick={run} loading={loading}><Sparkles size={16} /> {t("generate")}</Button>
          <div className="mt-3 w-full"><ErrorNote error={error} /></div>
        </div>
      ) : (
        <div className="fade-up space-y-3">
          <p className="text-[14px] text-slate-700">{res.summary}</p>
          <div className="space-y-1.5">
            {res.budgets.map((b) => {
              const diff = b.proposed_plan - b.current_plan;
              return (
                <div key={b.fund_id} className="rounded-xl border border-line p-2.5">
                  <div className="flex items-center justify-between gap-2 text-[14px]">
                    <span className="font-medium">{res.names[b.fund_id]}</span>
                    <span className="flex items-center gap-2">
                      <Money value={b.proposed_plan} lang={lang} short className="font-semibold" />
                      {diff !== 0 && <Badge tone={diff > 0 ? "amber" : "green"}>{diff > 0 ? "+" : "−"}<Money value={Math.abs(diff)} lang={lang} short /></Badge>}
                    </span>
                  </div>
                  <div className="text-[12px] text-muted">{b.reason}</div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 text-[13px]">
            <span>Jami reja / kutilgan daromad</span>
            <span className="font-semibold"><Money value={total} lang={lang} short /> / <Money value={res.expected_income} lang={lang} short /></span>
          </div>
          <Button variant="ghost" size="sm" onClick={run} loading={loading}>↻ Qayta</Button>
        </div>
      )}
    </Card>
  );
}

function MonthlyReport() {
  const { t, month } = useApp();
  const [res, setRes] = useState<{ month: string; markdown: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      setRes(await api("/api/ai/report", { body: { month } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <Card
      title={<span className="flex items-center gap-2"><Sparkles size={17} className="text-brand-700" /> {t("monthly_report")} · {month}</span>}
      action={res && <Button size="sm" variant="outline" onClick={() => window.print()}><Printer size={14} /> PDF</Button>}
    >
      {!res ? (
        <div className="flex flex-col items-center py-6">
          <Button onClick={run} loading={loading}><Sparkles size={16} /> {t("generate")}</Button>
          <div className="mt-3 w-full"><ErrorNote error={error} /></div>
        </div>
      ) : (
        <div className="fade-up">
          <Markdown text={res.markdown} />
          <Button className="no-print mt-4" variant="ghost" size="sm" onClick={run} loading={loading}>↻ Qayta</Button>
        </div>
      )}
    </Card>
  );
}
