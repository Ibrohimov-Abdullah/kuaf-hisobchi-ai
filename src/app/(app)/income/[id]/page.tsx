"use client";
import { use } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowDownToLine, ShieldCheck, ShieldAlert, User, CalendarDays, Building2, Receipt, Info } from "lucide-react";
import { useApp, api } from "@/components/app-context";
import { Card, Money, Skeleton, ErrorNote, Badge, useAsync } from "@/components/ui";
import { fmtDate } from "@/lib/i18n";

interface Detail {
  id: number;
  ts: string;
  amount: number;
  source: { id: number; name: string; color: string; description: string };
  counterparty: string;
  description: string;
  creator: string;
  source_month_total: number;
  source_month_count: number;
  org_month_total: number;
  splits: {
    ledger_id: number; fund_id: number; fund: string; color: string; amount: number; rule: string;
    fund_balance_now: number; fund_status: "ok" | "warn" | "over";
    next_expenses: { id: number; ts: string; amount: number; description: string; counterparty: string }[];
  }[];
  integrity: { hash: string; prev_hash: string; ok: boolean };
}

export default function IncomeDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { lang } = useApp();
  const d = useAsync(() => api<Detail>(`/api/income/${id}`), [id]);

  if (d.error) return <div className="mx-auto max-w-4xl"><ErrorNote error={d.error} /></div>;
  if (d.loading || !d.data) return <div className="mx-auto max-w-4xl space-y-4"><Skeleton className="h-40" /><Skeleton className="h-80" /></div>;
  const x = d.data;
  const shareOfSource = x.source_month_total > 0 ? Math.round((x.amount / x.source_month_total) * 100) : 0;
  const shareOfOrg = x.org_month_total > 0 ? Math.round((x.amount / x.org_month_total) * 100) : 0;

  return (
    <div className="fade-up mx-auto max-w-4xl space-y-5">
      <Link href="/income" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"><ArrowLeft size={15} /> Daromadlar</Link>

      {/* Header */}
      <div className="card overflow-hidden">
        <div className="h-1.5" style={{ background: x.source.color }} />
        <div className="flex flex-wrap items-start gap-4 p-5 sm:p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: x.source.color + "1a", color: x.source.color }}><ArrowDownToLine size={22} /></div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium text-muted">Tushum #{x.id} · {x.source.name}</div>
            <div className="mt-0.5 text-3xl font-semibold tracking-tight text-brand-700">+<Money value={x.amount} lang={lang} /></div>
            <div className="mt-1 text-[14px] text-slate-600">{x.description || "—"}</div>
          </div>
          <Badge tone={x.integrity.ok ? "green" : "red"}>{x.integrity.ok ? "✓ Zanjirda tasdiqlangan" : "⚠ O'zgartirilgan!"}</Badge>
        </div>
        <div className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-4">
          <Fact icon={<CalendarDays size={14} />} label="Sana" value={fmtDate(x.ts, lang)} />
          <Fact icon={<Building2 size={14} />} label="To'lovchi" value={x.counterparty || "—"} />
          <Fact icon={<User size={14} />} label="Kiritdi" value={x.creator} />
          <Fact icon={<Info size={14} />} label="Manba" value={x.source.name} />
        </div>
      </div>

      {/* Context */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card p-4">
          <div className="text-[12px] text-muted">«{x.source.name}» manbasining shu oydagi daromadi</div>
          <div className="mt-1 text-xl font-semibold"><Money value={x.source_month_total} lang={lang} /></div>
          <div className="mt-1 text-[12.5px] text-slate-600">Bu to&apos;lov — shu manba tushumining <b>{shareOfSource}%</b> ({x.source_month_count} ta to&apos;lovdan biri)</div>
        </div>
        <div className="card p-4">
          <div className="text-[12px] text-muted">Tashkilotning shu oydagi jami daromadi</div>
          <div className="mt-1 text-xl font-semibold"><Money value={x.org_month_total} lang={lang} /></div>
          <div className="mt-1 text-[12.5px] text-slate-600">Bu to&apos;lov — oy daromadining <b>{shareOfOrg}%</b></div>
        </div>
      </div>

      {/* Split */}
      <Card title="Bu pul qaysi budjetlarga taqsimlandi">
        <p className="-mt-1 mb-3 text-[13px] text-muted">{x.source.description ? `${x.source.description}. ` : ""}Tushum kelgan zahoti taqsimot qoidalari bo&apos;yicha avtomatik bo&apos;lindi.</p>
        <div className="flex h-3 overflow-hidden rounded-full">
          {x.splits.map((s) => <div key={s.ledger_id} style={{ width: `${(s.amount / x.amount) * 100}%`, background: s.color }} title={s.fund} />)}
        </div>
        <div className="mt-4 space-y-3">
          {x.splits.map((s) => (
            <div key={s.ledger_id} className="rounded-xl border border-line p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ background: s.color }} />
                <span className="font-medium">{s.fund}</span>
                <span className="text-[12px] text-muted">{s.rule.replace("Avto-taqsimot", "qoida:")}</span>
                <span className="ml-auto font-semibold"><Money value={s.amount} lang={lang} /></span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
                <span>Budjetning hozirgi qoldig&apos;i: <Money value={s.fund_balance_now} lang={lang} short className={s.fund_balance_now < 0 ? "font-medium text-rose-600" : "font-medium text-ink"} /></span>
                {s.fund_status !== "ok" && <Badge tone={s.fund_status === "over" ? "red" : "amber"}>{s.fund_status === "over" ? "rejadan oshgan" : "rejaga yaqin"}</Badge>}
              </div>
              {s.next_expenses.length > 0 && (
                <div className="mt-2.5 border-t border-dashed border-line pt-2">
                  <div className="mb-1 flex items-center gap-1 text-[11.5px] font-medium text-muted"><Receipt size={12} /> Shundan keyin bu budjetdan qilingan xarajatlar</div>
                  {s.next_expenses.map((e) => (
                    <div key={e.id} className="flex justify-between gap-3 py-0.5 text-[12.5px]">
                      <span className="truncate text-slate-600">{fmtDate(e.ts, lang)} · {e.counterparty || e.description}</span>
                      <Money value={e.amount} lang={lang} short className="shrink-0 font-medium" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Integrity */}
      <Card title={<span className="flex items-center gap-2">{x.integrity.ok ? <ShieldCheck size={16} className="text-emerald-600" /> : <ShieldAlert size={16} className="text-rose-600" />} Yozuvning himoyasi</span>}>
        <p className="-mt-1 text-[13px] text-slate-600">
          Bu yozuv oldingi yozuvning xeshi bilan bog&apos;langan (HMAC-SHA256 zanjiri). Kimdir bazada summani yoki sanani o&apos;zgartirsa, xesh mos kelmay qoladi va tizim buni darhol ko&apos;rsatadi. To&apos;lovchi nomi bazada AES-256-GCM bilan shifrlangan.
        </p>
        <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3">
          <div className="text-[11px] text-muted">Xesh</div>
          <div className="break-all font-mono text-[11px] text-slate-700">{x.integrity.hash}</div>
          <div className="pt-1 text-[11px] text-muted">Oldingi yozuv xeshi</div>
          <div className="break-all font-mono text-[11px] text-slate-500">{x.integrity.prev_hash}</div>
        </div>
      </Card>
    </div>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="bg-white px-4 py-3">
      <div className="flex items-center gap-1.5 text-[11.5px] text-muted">{icon} {label}</div>
      <div className="mt-0.5 truncate text-[13.5px] font-medium">{value}</div>
    </div>
  );
}
