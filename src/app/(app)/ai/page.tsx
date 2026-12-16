"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Sparkles, Send, ShieldCheck, Wrench, RotateCcw, CheckCircle2, XCircle, AlertTriangle, Hand } from "lucide-react";
import { useApp, api } from "@/components/app-context";
import { Button, Markdown, cn } from "@/components/ui";
import { honorific, greeting } from "@/lib/i18n";

interface ActionCard { id: string; kind: string; title: string; lines: [string, string][]; warnings: string[] }
interface ActionState { status: "pending" | "busy" | "done" | "cancelled" | "error"; note?: string; link?: string }
interface Msg { role: "user" | "assistant"; content: string; tools?: string[]; masked?: number; actions?: ActionCard[] }

const TOOL_LABEL: Record<string, string> = {
  get_overview: "Umumiy holat",
  get_sources: "Manbalar",
  get_fund: "Budjet",
  search_expenses: "Xarajatlar qidiruvi",
  trace_expense: "Pul izi",
  simulate_spend: "Simulyator",
  list_requests: "So'rovlar",
  monthly_trend: "Oylik dinamika",
  propose_expense_request: "So'rov tayyorlash",
  propose_income: "Daromad tayyorlash",
  propose_request_decision: "Qaror tayyorlash",
  propose_budget_plan: "Reja tayyorlash",
};

const ACT_SUGGEST: Record<string, Record<string, string[]>> = {
  director: {
    uz: ["Kutilayotgan so'rovlarni ko'rsat va qaysini tasdiqlash xavfsizligini ayt", "Marketing budjetining oylik rejasini 35 mln ga oshir"],
    ru: ["Покажи ожидающие заявки и какие безопасно одобрить", "Увеличь месячный план бюджета Marketing до 35 млн"],
    en: ["Show pending requests and which are safe to approve", "Raise the Marketing budget's monthly plan to 35M"],
  },
  accountant: {
    uz: ["Bugun ijaradan 12 mln tushdi, \"Oqtepa Savdo\" to'ladi — kiritib qo'y", "Xo'jalik budjetidan elektr uchun 4.2 mln so'rov yarat"],
    ru: ["Сегодня пришло 12 млн за аренду от «Oqtepa Savdo» — внеси", "Создай заявку на 4.2 млн за электричество из бюджета Xo'jalik"],
    en: ["12M rent came in today from \"Oqtepa Savdo\" — record it", "Create a 4.2M electricity request from the Xo'jalik budget"],
  },
  head: {
    uz: ["Budjetimda qancha qoldi va oy oxirigacha yetadimi?", "Konferensiya zali bezagi uchun 3 mln so'rov yarat"],
    ru: ["Сколько осталось в моём бюджете и хватит ли до конца месяца?", "Создай заявку на 3 млн на оформление зала"],
    en: ["How much is left in my budget and will it last the month?", "Create a 3M request for decorating the conference hall"],
  },
};

const SUGGEST: Record<string, string[]> = {
  uz: [
    "Bu oy qaysi budjetlar rejadan oshib ketdi?",
    "Nur Servis MChJ ga dekabrda qancha to'landi? Shubhali narsa bormi?",
    "Qaysi faoliyat eng ko'p daromad keltirmoqda va uning puli nimaga sarflanmoqda?",
    "Tadbirlarga yana 25 mln sarflasak nima bo'ladi?",
  ],
  ru: [
    "Какие бюджеты превысили план в этом месяце?",
    "Сколько заплатили Nur Servis MChJ в декабре? Есть что-то подозрительное?",
    "Какое направление приносит больше всего дохода?",
    "Что будет, если потратить ещё 25 млн на мероприятия?",
  ],
  en: [
    "Which budgets are over plan this month?",
    "How much did we pay Nur Servis MChJ in December? Anything suspicious?",
    "Which activity brings the most income and where does its money go?",
    "What happens if we spend another 25M on events?",
  ],
};

export default function AiPage() {
  const { t, lang, me, refreshMe } = useApp();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [acts, setActs] = useState<Record<string, ActionState>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const L = lang === "uzc" ? "uz" : lang;
  const h = honorific(me.user.role, lang);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, loading, acts]);

  const send = async (text?: string) => {
    const q = (text ?? input).trim();
    if (!q || loading) return;
    const next: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs(next);
    setInput("");
    setLoading(true);
    try {
      const r = await api<{ answer: string; tools_used: string[]; masked: number; actions: ActionCard[] }>("/api/ai/chat", {
        body: { messages: next.map(({ role, content }) => ({ role, content })), lang },
      });
      setMsgs([...next, { role: "assistant", content: r.answer, tools: r.tools_used, masked: r.masked, actions: r.actions }]);
    } catch (e) {
      setMsgs([...next, { role: "assistant", content: "❗ " + (e as Error).message }]);
    } finally {
      setLoading(false);
    }
  };

  const decide = async (a: ActionCard, confirm: boolean) => {
    setActs((s) => ({ ...s, [a.id]: { status: "busy" } }));
    try {
      const r = await api<{ ok: boolean; request_id?: number; income_id?: number; approved?: boolean; flags?: number }>(`/api/ai/action/${a.id}`, { body: { confirm } });
      if (!confirm) return setActs((s) => ({ ...s, [a.id]: { status: "cancelled", note: "Bekor qilindi" } }));
      let note = "Bajarildi ✓";
      let link: string | undefined;
      if (a.kind === "create_request") { note = `So'rov #${r.request_id} yaratildi — direktorga yuborildi`; link = "/expenses"; }
      if (a.kind === "add_income") { note = "Daromad yozildi va budjetlarga taqsimlandi"; link = "/income"; }
      if (a.kind === "decide_request") { note = r.approved ? `#${r.request_id} tasdiqlandi — pul budjetdan yechildi` : `#${r.request_id} rad etildi`; link = "/expenses"; }
      if (a.kind === "set_plan") { note = "Oylik reja yangilandi"; link = "/funds"; }
      setActs((s) => ({ ...s, [a.id]: { status: "done", note, link } }));
      refreshMe();
    } catch (e) {
      setActs((s) => ({ ...s, [a.id]: { status: "error", note: (e as Error).message } }));
    }
  };

  return (
    <div className="fade-up mx-auto flex h-[calc(100vh-150px)] max-w-3xl flex-col lg:h-[calc(100vh-110px)]">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Sparkles className="text-brand-700" size={22} /> {t("nav_ai")}</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
            <ShieldCheck size={14} className="text-emerald-600" /> Har bir amal sizning tasdig&apos;ingiz bilan · maxfiy nomlar yashiriladi · {me.user.role === "head" ? "faqat o'z budjetingiz" : "to'liq ruxsat"}
          </p>
        </div>
        {msgs.length > 0 && <Button variant="ghost" size="sm" onClick={() => setMsgs([])}><RotateCcw size={14} /> Yangi</Button>}
      </div>

      <div className="card flex-1 overflow-y-auto p-4 sm:p-5">
        {msgs.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Sparkles size={26} /></div>
            <div className="mt-3 text-lg font-semibold">{greeting(lang)}, {h}!</div>
            <p className="mt-1 max-w-md text-[14px] text-muted">
              {L === "ru" ? "Спросите что угодно о деньгах или поручите работу — я подготовлю, вы подтвердите." : L === "en" ? "Ask anything about the money, or give me a task — I prepare it, you confirm." : "Pul haqida istalgan savolni bering yoki ish buyuring — men tayyorlayman, siz tasdiqlaysiz."}
            </p>
            <div className="mt-5 grid w-full max-w-xl gap-2 sm:grid-cols-2">
              {(SUGGEST[L] ?? SUGGEST.uz).map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-xl border border-line bg-white p-3 text-left text-[13.5px] transition hover:border-brand-500 hover:bg-brand-50/40">{s}</button>
              ))}
              {(ACT_SUGGEST[me.user.role]?.[L] ?? []).map((s) => (
                <button key={s} onClick={() => send(s)} className="flex items-start gap-2 rounded-xl border border-violet-200 bg-violet-50/50 p-3 text-left text-[13.5px] transition hover:border-violet-400">
                  <Hand size={15} className="mt-0.5 shrink-0 text-violet-600" /> {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {msgs.map((m, i) => (
              <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                {m.role === "user" ? (
                  <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-700 px-4 py-2.5 text-[14px] text-white">{m.content}</div>
                ) : (
                  <div className="max-w-[92%]">
                    <div className="rounded-2xl rounded-bl-md bg-slate-50 px-4 py-3"><Markdown text={m.content} /></div>
                    {m.actions?.map((a) => {
                      const st = acts[a.id] ?? { status: "pending" };
                      return (
                        <div key={a.id} className={cn("mt-2 overflow-hidden rounded-2xl border-2 bg-white", st.status === "done" ? "border-emerald-300" : st.status === "cancelled" || st.status === "error" ? "border-slate-200" : "border-violet-300")}>
                          <div className="flex items-center gap-2 bg-violet-50 px-4 py-2 text-[13px] font-semibold text-violet-800">
                            <Hand size={14} /> {a.title}
                            <span className="ml-auto text-[11px] font-medium text-violet-600">AI tayyorladi · tasdig&apos;ingiz kerak</span>
                          </div>
                          <dl className="divide-y divide-line px-4 text-[13px]">
                            {a.lines.map(([k, v]) => (
                              <div key={k} className="flex justify-between gap-4 py-1.5"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
                            ))}
                          </dl>
                          {a.warnings.length > 0 && (
                            <div className="mx-4 mb-2 space-y-1 rounded-xl bg-amber-50 p-2.5 text-[12.5px] text-amber-800">
                              {a.warnings.map((w) => <div key={w} className="flex gap-1.5"><AlertTriangle size={13} className="mt-0.5 shrink-0" /> {w}</div>)}
                            </div>
                          )}
                          <div className="flex items-center gap-2 border-t border-line px-4 py-2.5">
                            {st.status === "pending" || st.status === "busy" ? (
                              <>
                                <Button size="sm" loading={st.status === "busy"} onClick={() => decide(a, true)}><CheckCircle2 size={15} /> {L === "en" ? "Confirm" : t("verify")}</Button>
                                <Button size="sm" variant="ghost" disabled={st.status === "busy"} onClick={() => decide(a, false)}>{t("cancel")}</Button>
                              </>
                            ) : (
                              <div className={cn("flex items-center gap-1.5 text-[13px] font-medium", st.status === "done" ? "text-emerald-700" : st.status === "error" ? "text-rose-600" : "text-muted")}>
                                {st.status === "done" ? <CheckCircle2 size={15} /> : <XCircle size={15} />} {st.note}
                                {st.link && <Link href={st.link} className="ml-2 text-brand-700 underline">→</Link>}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {(m.tools?.length || m.masked) ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 px-1 text-[11.5px] text-muted">
                        {[...new Set(m.tools ?? [])].map((tl) => (
                          <span key={tl} className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 ring-1 ring-line"><Wrench size={10} /> {TOOL_LABEL[tl] ?? tl}</span>
                        ))}
                        {!!m.masked && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700"><ShieldCheck size={10} /> {m.masked} ta nom yashirildi</span>}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-[13px] text-muted">
                <span className="flex gap-1">{[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: `${d * 0.15}s` }} />)}</span>
                {t("thinking")}
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-3 flex gap-2">
        <input className="input flex-1" placeholder={t("ai_placeholder")} value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} />
        <Button type="submit" loading={loading} disabled={!input.trim()}><Send size={16} /></Button>
      </form>
    </div>
  );
}
