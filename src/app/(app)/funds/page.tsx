"use client";
import { useEffect, useState } from "react";
import { Settings2, Save, HelpCircle, ChevronDown } from "lucide-react";
import { useApp, api } from "@/components/app-context";
import { Card, Button, Money, Progress, Badge, Modal, ErrorNote, useAsync, Skeleton } from "@/components/ui";
import type { FundRow } from "@/lib/finance";

type FundFull = FundRow & { composition: { source_id: number; name: string; color: string; amount: number; share: number }[] };

export default function FundsPage() {
  const { t, lang, month, isDirector, me } = useApp();
  const funds = useAsync(() => api<FundFull[]>(`/api/funds?month=${month}`), [month]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [edit, setEdit] = useState<FundFull | null>(null);

  return (
    <div className="fade-up mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("nav_funds")}</h1>
        {me.user.role !== "head" && <Button variant="outline" onClick={() => setRulesOpen(true)}><Settings2 size={16} /> {t("rules")}</Button>}
      </div>
      <FundsExplainer />
      {funds.loading ? <Skeleton className="h-96" /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {funds.data!.map((f) => (
            <div key={f.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-1.5 rounded-full" style={{ background: f.color }} />
                  <div className="font-semibold">{f.name}</div>
                </div>
                <Badge tone={f.status === "over" ? "red" : f.status === "warn" ? "amber" : "green"}>
                  {f.monthly_plan > 0 ? `ijro ${f.usage_pct}%` : "zaxira"}
                </Badge>
              </div>
              <div className="mt-4 text-[12px] text-muted">{t("balance")}</div>
              <div className={`text-2xl font-semibold tracking-tight ${f.balance < 0 ? "text-rose-600" : ""}`}><Money value={f.balance} lang={lang} /></div>
              {f.monthly_plan > 0 && (
                <div className="mt-3">
                  <Progress pct={f.usage_pct} status={f.status} />
                  <div className="mt-1.5 flex justify-between text-[12px] text-muted">
                    <span>{t("spent")}: <Money value={f.spent_period} lang={lang} short /></span>
                    <span>{t("plan")}: <Money value={f.monthly_plan} lang={lang} short /></span>
                  </div>
                </div>
              )}
              <div className="mt-4 border-t border-line pt-3">
                <div className="mb-2 text-[12px] font-medium text-muted">Qaysi manbalardan tuzilgan</div>
                <div className="flex h-2 overflow-hidden rounded-full bg-slate-100">
                  {f.composition.map((c) => <div key={c.source_id} style={{ width: `${c.share * 100}%`, background: c.color }} />)}
                </div>
                <div className="mt-2 space-y-0.5 text-[12px]">
                  {f.composition.map((c) => (
                    <div key={c.source_id} className="flex justify-between"><span className="text-slate-600">{c.name}</span><span className="font-medium">{Math.round(c.share * 100)}%</span></div>
                  ))}
                </div>
              </div>
              {isDirector && <Button size="sm" variant="ghost" className="mt-3 self-start" onClick={() => setEdit(f)}>{t("plan")} ✎</Button>}
            </div>
          ))}
        </div>
      )}
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <PlanModal fund={edit} onClose={() => setEdit(null)} onDone={funds.reload} />
    </div>
  );
}

function PlanModal({ fund, onClose, onDone }: { fund: FundFull | null; onClose: () => void; onDone: () => void }) {
  const { t } = useApp();
  const [plan, setPlan] = useState("");
  const [reserve, setReserve] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (fund) {
      setPlan(String(fund.monthly_plan));
      setReserve(String(fund.min_reserve_pct));
    }
  }, [fund]);
  const save = async () => {
    try {
      await api("/api/funds", { method: "PUT", body: { id: fund!.id, monthly_plan: Number(plan), min_reserve_pct: Number(reserve) } });
      onDone();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal open={!!fund} onClose={onClose} title={fund?.name}>
      <div className="space-y-4">
        <div><label className="label">{t("plan")} (so&apos;m / oy)</label><input className="input num" inputMode="numeric" value={Number(plan || 0).toLocaleString("ru-RU")} onChange={(e) => setPlan(e.target.value.replace(/\D/g, ""))} /></div>
        <div><label className="label">Minimal zaxira (% rejadan)</label><input className="input" inputMode="numeric" value={reserve} onChange={(e) => setReserve(e.target.value.replace(/\D/g, ""))} /></div>
        <ErrorNote error={error} />
        <Button className="w-full" onClick={save}>{t("save")}</Button>
      </div>
    </Modal>
  );
}

function RulesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, me, isDirector } = useApp();
  const rules = useAsync(() => (open ? api<{ source_id: number; fund_id: number; percent: number }[]>("/api/rules") : Promise.resolve([])), [open]);
  const [src, setSrc] = useState(me.sources[0]?.id ?? 0);
  const [vals, setVals] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const v: Record<number, string> = {};
    for (const f of me.funds) v[f.id] = "";
    for (const r of rules.data ?? []) if (r.source_id === src) v[r.fund_id] = String(r.percent);
    setVals(v);
    setMsg(null);
    setError(null);
  }, [rules.data, src, me.funds]);

  const total = Object.values(vals).reduce((s, v) => s + (Number(v) || 0), 0);
  const save = async () => {
    setError(null);
    try {
      await api("/api/rules", { method: "PUT", body: { source_id: src, rules: Object.entries(vals).map(([fund_id, p]) => ({ fund_id: Number(fund_id), percent: Number(p) || 0 })) } });
      setMsg("✅ Saqlandi. Keyingi tushumlar yangi qoida bo'yicha taqsimlanadi.");
      rules.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t("rules")} wide>
      <p className="-mt-2 mb-4 text-[13px] text-muted">{t("rules_hint")}</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {me.sources.map((s) => (
          <button key={s.id} onClick={() => setSrc(s.id)} className={`rounded-xl px-3 py-1.5 text-[13px] font-medium ${src === s.id ? "bg-ink text-white" : "bg-slate-100 text-slate-700"}`}>{s.name}</button>
        ))}
      </div>
      <div className="space-y-2">
        {me.funds.map((f) => (
          <div key={f.id} className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: f.color }} />
            <span className="flex-1 text-[14px]">{f.name}</span>
            <input
              className="input w-24 text-right"
              inputMode="decimal"
              disabled={!isDirector}
              value={vals[f.id] ?? ""}
              onChange={(e) => setVals({ ...vals, [f.id]: e.target.value.replace(/[^\d.]/g, "") })}
              placeholder="0"
            />
            <span className="w-4 text-muted">%</span>
          </div>
        ))}
      </div>
      <div className={`mt-4 flex items-center justify-between rounded-xl px-3 py-2 text-[14px] font-semibold ${Math.abs(total - 100) < 0.01 ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
        <span>Jami</span><span>{Math.round(total * 100) / 100}%</span>
      </div>
      {msg && <div className="mt-3 text-[13px] text-emerald-700">{msg}</div>}
      <div className="mt-3"><ErrorNote error={error} /></div>
      {isDirector ? (
        <Button className="mt-4 w-full" onClick={save} disabled={Math.abs(total - 100) > 0.01}><Save size={16} /> {t("save")}</Button>
      ) : (
        <p className="mt-4 text-[13px] text-muted">🔒 Qoidalarni faqat direktor o&apos;zgartira oladi.</p>
      )}
    </Modal>
  );
}

const TERMS: [string, string][] = [
  ["Budjet (fond)", "Bitta bank hisobidagi pulning ichki «cho'ntagi». Har bir daromad taqsimot qoidalari bo'yicha budjetlarga bo'linadi, har bir xarajat esa bitta budjetdan to'lanadi."],
  ["Qoldiq", "Budjetda hozir bor pul = unga tushgan barcha mablag' − undan qilingan barcha xarajatlar. Qizil bo'lsa — budjet minusda."],
  ["Reja (oylik reja)", "Shu budjetdan bir oyda sarflash mumkin bo'lgan limit. Direktor belgilaydi (✎ tugmasi yoki AI orqali). Reja — bu pul emas, bu chegara: qoldiq ko'p bo'lsa ham, rejadan oshish ogohlantirish beradi."],
  ["Sarflandi", "Tanlangan oyda shu budjetdan tasdiqlangan xarajatlar jami."],
  ["Ijro %", "Sarflandi ÷ Reja. 🟢 80% gacha — normal, 🟠 80–100% — ehtiyot bo'ling, 🔴 100% dan yuqori — reja oshib ketdi."],
  ["Zaxira chegarasi", "Rejaning ma'lum foizi (masalan 10%) qoldiqda doim turishi kerak. Xarajat qoldiqni shu chegaradan pastga tushirsa, tizim so'rovda ogohlantiradi."],
  ["Zaxira fondi", "Oylik rejasi yo'q budjet — favqulodda holatlar uchun yig'ilib boradi."],
  ["Qaysi manbalardan tuzilgan", "Budjetdagi pulning necha foizi qaysi daromad manbasidan kelgani. Shu nisbat bo'yicha har bir xarajat manbalarga bog'lanadi — «Qaysi pul to'ladi?» shundan hisoblanadi."],
  ["Taqsimot qoidalari", "Har bir manba tushumi budjetlarga qanday foizda bo'linadi (jami 100%). Masalan, asosiy faoliyatning 55% i Ish haqiga ketadi."],
];

function FundsExplainer() {
  const [open, setOpen] = useState(false);
  return (
    <div className="card overflow-hidden">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-5 py-3 text-left text-[14px] font-medium hover:bg-slate-50">
        <HelpCircle size={16} className="text-brand-700" /> Budjetlar qanday ishlaydi? Reja, qoldiq, ijro — nima degani?
        <ChevronDown size={16} className={`ml-auto text-muted transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <dl className="grid gap-x-6 gap-y-3 border-t border-line px-5 py-4 sm:grid-cols-2">
          {TERMS.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[13px] font-semibold">{k}</dt>
              <dd className="mt-0.5 text-[13px] leading-relaxed text-slate-600">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
