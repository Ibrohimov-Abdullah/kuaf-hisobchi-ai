"use client";
import Link from "next/link";
import { ArrowDownToLine, ArrowUpFromLine, Wallet, Clock, Sparkles, FileSpreadsheet, LineChart, ArrowRight } from "lucide-react";
import { useApp, api } from "@/components/app-context";
import { Card, Stat, Money, Progress, Badge, useAsync, Skeleton, ErrorNote } from "@/components/ui";
import { MoneyFlow, TrendChart } from "@/components/charts";
import type { FundRow } from "@/lib/finance";
import { honorific, greeting } from "@/lib/i18n";

interface Overview {
  month: string;
  kpi: { income: number; spent: number; balance: number; pending: number; pending_sum: number };
  funds: FundRow[];
  sources: { id: number; name: string; color: string; income_period: number; income_total: number; spent_total: number; spent_period: number; remaining: number }[];
  sankey: { nodes: { name: string; color: string; kind: "source" | "fund" | "category" | "rest" }[]; links: { source: number; target: number; value: number }[] };
  trend: { ym: string; income: number; expense: number }[];
}

export default function Dashboard() {
  const { t, lang, month, me } = useApp();
  const { data, error, loading } = useAsync(() => api<Overview>(`/api/overview?month=${month}`), [month]);

  if (error) return <ErrorNote error={error} />;
  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
        <Skeleton className="h-[420px]" />
      </div>
    );
  }
  const alerts = data.funds.filter((f) => f.status !== "ok");
  const totalIncome = data.sources.reduce((s, x) => s + x.income_period, 0);

  return (
    <div className="fade-up mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{greeting(lang)}, {honorific(me.user.role, lang)} 👋</h1>
          <p className="mt-0.5 text-[14px] text-muted">{me.user.name} · {t("tagline")}</p>
        </div>
        <Link href="/ai" className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-[14px] font-medium text-white shadow-sm hover:bg-slate-800">
          <Sparkles size={16} /> {t("nav_ai")}
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat tone="brand" icon={<ArrowDownToLine size={15} />} label={t("income_month")} value={<Money value={data.kpi.income} lang={lang} short />} hint={<Money value={data.kpi.income} lang={lang} />} />
        <Stat icon={<ArrowUpFromLine size={15} />} label={t("spent_month")} value={<Money value={data.kpi.spent} lang={lang} short />} hint={<Money value={data.kpi.spent} lang={lang} />} />
        <Stat icon={<Wallet size={15} />} label={t("total_balance")} value={<Money value={data.kpi.balance} lang={lang} short />} hint={<Money value={data.kpi.balance} lang={lang} />} />
        <Link href="/expenses">
          <Stat
            tone={data.kpi.pending > 0 ? "warn" : "default"}
            icon={<Clock size={15} />}
            label={t("pending")}
            value={data.kpi.pending}
            hint={data.kpi.pending > 0 ? <Money value={data.kpi.pending_sum} lang={lang} /> : "—"}
          />
        </Link>
      </div>

      {alerts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {alerts.map((f) => (
            <Link key={f.id} href="/funds" className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium ${f.status === "over" ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-900"}`}>
              {f.status === "over" ? "🔴" : "🟠"} {f.name}: {t("usage")} {f.usage_pct}%
              {f.balance < 0 && <span>· {t("balance")} <Money value={f.balance} lang={lang} short /></span>}
            </Link>
          ))}
        </div>
      )}

      <Card title={t("money_flow")} action={<Badge tone="brand">{data.month}</Badge>}>
        <MoneyFlow data={data.sankey} lang={lang} />
      </Card>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3" title={t("funds")} action={<Link href="/funds" className="text-[13px] font-medium text-brand-700 hover:underline">{t("rules")} →</Link>}>
          <div className="space-y-4">
            {data.funds.map((f) => (
              <div key={f.id}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-[14px]">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: f.color }} />
                    <span className="truncate font-medium">{f.name}</span>
                  </div>
                  <div className="flex shrink-0 items-baseline gap-3 text-[13px]">
                    <span className="text-muted">
                      <Money value={f.spent_period} lang={lang} short /> / {f.monthly_plan > 0 ? <Money value={f.monthly_plan} lang={lang} short /> : "—"}
                    </span>
                    <span className={`w-24 text-right font-semibold ${f.balance < 0 ? "text-rose-600" : ""}`}>
                      <Money value={f.balance} lang={lang} short />
                    </span>
                  </div>
                </div>
                {f.monthly_plan > 0 ? <Progress pct={f.usage_pct} status={f.status} /> : <div className="h-2 rounded-full bg-slate-100" />}
              </div>
            ))}
            <div className="flex justify-end gap-6 border-t border-line pt-3 text-[12px] text-muted">
              <span>{t("spent")} / {t("plan")}</span>
              <span>{t("balance")}</span>
            </div>
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-2">
          {data.sources.length > 0 && (
            <Card title={t("sources")}>
              <div className="space-y-3">
                {data.sources.map((s) => (
                  <div key={s.id} className="flex items-center gap-3">
                    <span className="h-9 w-1.5 rounded-full" style={{ background: s.color }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-medium">{s.name}</div>
                      <div className="text-[12px] text-muted">
                        {totalIncome > 0 ? Math.round((s.income_period / totalIncome) * 100) : 0}% · {t("spent")} <Money value={s.spent_period} lang={lang} short />
                      </div>
                    </div>
                    <div className="text-right text-[14px] font-semibold"><Money value={s.income_period} lang={lang} short /></div>
                  </div>
                ))}
              </div>
            </Card>
          )}
          <Card title={`${t("income")} / ${t("spent")}`}>
            <TrendChart data={data.trend} lang={lang} labels={{ income: t("income"), expense: t("spent") }} />
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:hidden">
        {[
          { href: "/income", icon: ArrowDownToLine, label: t("nav_income"), show: me.user.role !== "head" },
          { href: "/import", icon: FileSpreadsheet, label: t("nav_import"), show: me.user.role !== "head" },
          { href: "/reports", icon: LineChart, label: t("nav_reports"), show: true },
        ].filter((x) => x.show).map((x) => (
          <Link key={x.href} href={x.href} className="card flex items-center gap-2 p-3.5 text-[14px] font-medium">
            <x.icon size={18} className="text-brand-700" /> <span className="flex-1">{x.label}</span> <ArrowRight size={14} className="text-muted" />
          </Link>
        ))}
      </div>
    </div>
  );
}
