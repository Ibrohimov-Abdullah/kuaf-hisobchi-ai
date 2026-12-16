"use client";
import { useState } from "react";
import { Plus, Search, Sparkles, Camera, Send, Route, Check, X, Bot } from "lucide-react";
import { useApp, api } from "@/components/app-context";
import { Card, Button, Money, Badge, Flags, Modal, Empty, ErrorNote, Markdown, useAsync, Skeleton, cn } from "@/components/ui";
import { Donut } from "@/components/charts";
import { fmtDate, som } from "@/lib/i18n";

interface Req {
  id: number; fund_id: number; fund_name: string; amount: number; counterparty: string; description: string; category: string;
  status: string; flags: { code: string; level: string; data: Record<string, unknown> }[]; via: string; requester: string;
  ledger_id: number | null; created_at: string; decided_at: string | null;
}
interface Exp { id: number; ts: string; amount: number; fund_id: number; fund_name: string; counterparty: string; description: string; category: string }
interface Trace {
  id: number; ts: string; amount: number; fund_name: string; counterparty: string; description: string; category: string; hash: string;
  requested_by: string | null; approved_by: string | null; approved_at: string | null; balance_before: number; balance_after: number;
  by_source: { source_id: number; name: string; color: string; share: number; part: number }[];
}

export default function ExpensesPage() {
  const { t, lang, month, me, isDirector, refreshMe } = useApp();
  const [tab, setTab] = useState<"requests" | "ledger">("requests");
  const [q, setQ] = useState("");
  const [traceId, setTraceId] = useState<number | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const reqs = useAsync(() => api<Req[]>("/api/requests"), []);
  const exps = useAsync(() => api<Exp[]>(`/api/expenses?month=${month}`), [month]);

  const pending = (reqs.data ?? []).filter((r) => r.status === "pending");
  const done = (reqs.data ?? []).filter((r) => r.status !== "pending").slice(0, 15);
  const filtered = (exps.data ?? []).filter((e) => !q || `${e.counterparty} ${e.description} ${e.category} ${e.fund_name}`.toLowerCase().includes(q.toLowerCase()));

  const afterChange = () => {
    reqs.reload();
    exps.reload();
    refreshMe();
  };

  return (
    <div className="fade-up mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("nav_expenses")}</h1>
        <Button onClick={() => setNewOpen(true)}><Plus size={16} /> {t("new_request")}</Button>
      </div>

      <div className="inline-flex rounded-xl bg-slate-100 p-1">
        {(["requests", "ledger"] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={cn("rounded-lg px-4 py-1.5 text-[14px] font-medium transition", tab === k ? "bg-white shadow-sm" : "text-muted")}>
            {k === "requests" ? <>So&apos;rovlar {pending.length > 0 && <Badge tone="red">{pending.length}</Badge>}</> : "To'langan xarajatlar"}
          </button>
        ))}
      </div>

      {tab === "requests" && (
        <div className="space-y-5">
          {reqs.loading ? <Skeleton className="h-40" /> : pending.length === 0 ? (
            <Empty>✨ Kutilayotgan so&apos;rov yo&apos;q</Empty>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {pending.map((r) => <RequestCard key={r.id} r={r} canDecide={isDirector} onDone={afterChange} />)}
            </div>
          )}
          {done.length > 0 && (
            <Card title="Oxirgi qarorlar">
              <div className="divide-y divide-line">
                {done.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 py-2.5 text-[14px]">
                    <Badge tone={r.status === "approved" ? "green" : "red"}>{r.status === "approved" ? t("approved") : t("rejected")}</Badge>
                    <div className="min-w-0 flex-1 truncate">{r.description || r.category} <span className="text-muted">· {r.fund_name}</span></div>
                    <Money value={r.amount} lang={lang} className="font-semibold" />
                    {r.ledger_id && (
                      <button onClick={() => setTraceId(r.ledger_id)} className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50" title={t("trace")}><Route size={16} /></button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === "ledger" && (
        <Card>
          <div className="relative mb-4">
            <Search size={16} className="absolute left-3.5 top-3 text-muted" />
            <input className="input pl-10" placeholder="Qidirish: kontragent, izoh, kategoriya…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {exps.loading ? <Skeleton className="h-60" /> : filtered.length === 0 ? <Empty>{t("no_data")}</Empty> : (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[640px] text-[14px]">
                <thead>
                  <tr className="border-b border-line text-left text-[12px] uppercase tracking-wide text-muted">
                    <th className="px-5 py-2 font-medium">{t("date")}</th>
                    <th className="py-2 font-medium">{t("counterparty")}</th>
                    <th className="py-2 font-medium">{t("fund")}</th>
                    <th className="py-2 text-right font-medium">{t("amount")}</th>
                    <th className="px-5 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((e) => (
                    <tr key={e.id} className="border-b border-line/70 hover:bg-slate-50">
                      <td className="px-5 py-2.5 text-muted">{fmtDate(e.ts, lang)}</td>
                      <td className="py-2.5">
                        <div className="font-medium">{e.counterparty}</div>
                        <div className="text-[12px] text-muted">{e.description}</div>
                      </td>
                      <td className="py-2.5"><Badge>{e.fund_name}</Badge></td>
                      <td className="py-2.5 text-right font-semibold"><Money value={e.amount} lang={lang} /></td>
                      <td className="px-5 py-2.5 text-right">
                        <Button size="sm" variant="soft" onClick={() => setTraceId(e.id)}><Route size={14} /> {t("trace")}</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <TraceModal id={traceId} onClose={() => setTraceId(null)} />
      <NewRequestModal open={newOpen} onClose={() => setNewOpen(false)} onCreated={afterChange} funds={me.funds} />
    </div>
  );
}

function RequestCard({ r, canDecide, onDone }: { r: Req; canDecide: boolean; onDone: () => void }) {
  const { t, lang } = useApp();
  const [busy, setBusy] = useState<"ap" | "rj" | null>(null);
  const [ai, setAi] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const danger = r.flags.some((f) => f.level === "danger");

  const decide = async (approve: boolean) => {
    setBusy(approve ? "ap" : "rj");
    setError(null);
    try {
      await api(`/api/requests/${r.id}`, { body: { approve } });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const explain = async () => {
    setAiLoading(true);
    try {
      setAi((await api<{ text: string }>(`/api/ai/explain/${r.id}`, { body: {} })).text);
    } catch (e) {
      setAi("❗ " + (e as Error).message);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className={cn("card flex flex-col p-5", danger && "border-rose-200")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[12px] text-muted">
            #{r.id} · {fmtDate(r.created_at, lang)} {r.via !== "web" && <Badge tone="blue"><Send size={11} /> Telegram</Badge>}
          </div>
          <div className="mt-1 text-2xl font-semibold tracking-tight"><Money value={r.amount} lang={lang} /></div>
        </div>
        <Badge tone="amber">{t("status_pending")}</Badge>
      </div>
      <div className="mt-3 space-y-1 text-[14px]">
        <div><span className="text-muted">{t("fund")}:</span> <b>{r.fund_name}</b></div>
        <div><span className="text-muted">{t("counterparty")}:</span> {r.counterparty || "—"}</div>
        <div className="text-slate-600">{r.description}</div>
        <div className="text-[13px] text-muted">{t("requested_by")}: {r.requester}</div>
      </div>
      <div className="mt-3"><Flags flags={r.flags} lang={lang} /></div>
      {r.flags.length === 0 && <div className="mt-3 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[13px] text-emerald-800">✅ Shubhali holat aniqlanmadi</div>}
      {ai && <div className="mt-3 rounded-xl bg-slate-50 p-3"><div className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-brand-700"><Bot size={14} /> AI fikri</div><Markdown text={ai} /></div>}
      <ErrorNote error={error} />
      <div className="mt-4 flex flex-wrap gap-2 pt-1">
        {canDecide && (
          <>
            <Button size="sm" onClick={() => decide(true)} loading={busy === "ap"}><Check size={15} /> {t("approve")}</Button>
            <Button size="sm" variant="outline" onClick={() => decide(false)} loading={busy === "rj"}><X size={15} /> {t("reject")}</Button>
          </>
        )}
        {!ai && <Button size="sm" variant="ghost" onClick={explain} loading={aiLoading}><Sparkles size={15} /> AI fikri</Button>}
      </div>
    </div>
  );
}

export function TraceModal({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { t, lang } = useApp();
  const tr = useAsync(() => (id ? api<Trace>(`/api/expenses/${id}`) : Promise.resolve(null)), [id]);
  const d = tr.data;
  return (
    <Modal open={id !== null} onClose={onClose} title={<span className="flex items-center gap-2"><Route size={18} className="text-brand-700" /> {t("trace")}</span>} wide>
      {tr.loading || !d ? <Skeleton className="h-64" /> : (
        <div className="space-y-5">
          <div className="rounded-2xl bg-slate-50 p-4">
            <div className="text-[13px] text-muted">{fmtDate(d.ts, lang)} · {d.category}</div>
            <div className="mt-1 text-3xl font-semibold tracking-tight"><Money value={d.amount} lang={lang} /></div>
            <div className="mt-1 text-[14px]">{d.counterparty} — <span className="text-slate-600">{d.description}</span></div>
          </div>

          <div className="grid gap-5 sm:grid-cols-[150px_1fr] sm:items-center">
            <Donut data={d.by_source.map((s) => ({ name: s.name, value: s.part, color: s.color }))} lang={lang} size={150} />
            <div>
              <div className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-muted">{t("funded_by")}</div>
              <div className="mb-2 text-[14px]">📂 {t("fund")}: <b>{d.fund_name}</b></div>
              <div className="space-y-2">
                {d.by_source.map((s) => (
                  <div key={s.source_id} className="flex items-center gap-2.5 text-[14px]">
                    <span className="h-3 w-3 rounded-sm" style={{ background: s.color }} />
                    <span className="flex-1">{s.name} <span className="text-muted">({Math.round(s.share * 100)}%)</span></span>
                    <Money value={s.part} lang={lang} className="font-semibold" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line p-3">
              <div className="text-[12px] text-muted">{t("balance_before")}</div>
              <div className="font-semibold"><Money value={d.balance_before} lang={lang} /></div>
            </div>
            <div className="rounded-xl border border-line p-3">
              <div className="text-[12px] text-muted">{t("balance_after")}</div>
              <div className={cn("font-semibold", d.balance_after < 0 && "text-rose-600")}><Money value={d.balance_after} lang={lang} /></div>
            </div>
          </div>

          <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-[13px]">
            {d.requested_by && <div>👤 {t("requested_by")}: <b>{d.requested_by}</b></div>}
            {d.approved_by && <div>✅ {t("approved_by")}: <b>{d.approved_by}</b>{d.approved_at && <> · {fmtDate(d.approved_at, lang)}</>}</div>}
            <div className="truncate font-mono text-[11px] text-muted" title={d.hash}>🔗 HMAC: {d.hash}</div>
          </div>
        </div>
      )}
    </Modal>
  );
}

interface Scan {
  is_financial_document: boolean; counterparty: string; amount: number; currency: string; date: string | null;
  items: { name: string; qty: number; total: number }[]; category: string; description: string; suggested_fund_id: number;
  fund_reason: string; confidence: number; warnings: string[];
}

function NewRequestModal({ open, onClose, onCreated, funds }: { open: boolean; onClose: () => void; onCreated: () => void; funds: { id: number; name: string }[] }) {
  const { t, lang } = useApp();
  const [form, setForm] = useState({ fund_id: funds[0]?.id ?? 0, amount: "", counterparty: "", description: "", category: "" });
  const [scan, setScan] = useState<Scan | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flags, setFlags] = useState<Req["flags"] | null>(null);

  const reset = () => {
    setForm({ fund_id: funds[0]?.id ?? 0, amount: "", counterparty: "", description: "", category: "" });
    setScan(null);
    setError(null);
    setFlags(null);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setScanning(true);
    setError(null);
    const fd = new FormData();
    fd.append("file", f);
    try {
      const r = await api<Scan>("/api/ai/receipt", { form: fd });
      if (!r.is_financial_document) {
        setError("Bu moliyaviy hujjatga o'xshamaydi");
        return;
      }
      setScan(r);
      setForm({ fund_id: r.suggested_fund_id, amount: String(r.amount), counterparty: r.counterparty, description: r.description, category: r.category });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setScanning(false);
    }
  };

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const r = await api<{ id: number; flags: Req["flags"] }>("/api/requests", {
        body: { ...form, amount: Number(String(form.amount).replace(/\D/g, "")), via: scan ? "ai-receipt" : "web" },
      });
      setFlags(r.flags);
      onCreated();
      if (r.flags.length === 0) {
        reset();
        onClose();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={() => { reset(); onClose(); }} title={t("new_request")}>
      {flags ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-emerald-50 p-3 text-[14px] text-emerald-800">📨 So&apos;rov direktorga yuborildi. AI quyidagilarni aniqladi:</div>
          <Flags flags={flags} lang={lang} />
          <Button className="w-full" onClick={() => { reset(); onClose(); }}>OK</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed p-4 transition", scanning ? "border-brand-500 bg-brand-50" : "border-line hover:border-brand-500 hover:bg-brand-50/50")}>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
              {scanning ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Camera size={20} />}
            </div>
            <div className="text-[14px]">
              <div className="font-semibold">{scanning ? "AI hujjatni o'qiyapti…" : "AI bilan to'ldirish"}</div>
              <div className="text-muted">{t("scan_receipt")}</div>
            </div>
            <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} disabled={scanning} />
          </label>
          {scan && (
            <div className="rounded-xl bg-brand-50 p-3 text-[13px] text-brand-900">
              <div className="flex items-center gap-1.5 font-semibold"><Sparkles size={14} /> AI to&apos;ldirdi · ishonch {Math.round(scan.confidence * 100)}%</div>
              <div className="mt-1">{scan.fund_reason}</div>
              {scan.items.length > 0 && <div className="mt-1 text-brand-800">{scan.items.slice(0, 4).map((i) => `${i.name} (${som(i.total, lang)})`).join(", ")}</div>}
              {scan.warnings.length > 0 && <div className="mt-1 text-amber-800">⚠️ {scan.warnings.join("; ")}</div>}
            </div>
          )}
          <div>
            <label className="label">{t("fund")}</label>
            <select className="input" value={form.fund_id} onChange={(e) => setForm({ ...form, fund_id: Number(e.target.value) })}>
              {funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">{t("amount")} (so&apos;m)</label>
            <input className="input num text-lg font-semibold" inputMode="numeric" value={form.amount ? Number(String(form.amount).replace(/\D/g, "")).toLocaleString("ru-RU") : ""} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/\D/g, "") })} placeholder="25 000 000" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">{t("counterparty")}</label><input className="input" value={form.counterparty} onChange={(e) => setForm({ ...form, counterparty: e.target.value })} /></div>
            <div><label className="label">{t("category")}</label><input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
          </div>
          <div><label className="label">{t("description")}</label><input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <ErrorNote error={error} />
          <Button className="w-full" onClick={submit} loading={saving} disabled={!form.amount}>
            <Send size={16} /> Direktorga yuborish
          </Button>
        </div>
      )}
    </Modal>
  );
}
