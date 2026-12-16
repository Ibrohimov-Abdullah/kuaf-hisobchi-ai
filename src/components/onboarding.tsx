"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownToLine, Wallet, Receipt, Sparkles, ShieldCheck, Send, X, ChevronLeft, ChevronRight, HelpCircle, Landmark } from "lucide-react";
import { useApp } from "./app-context";
import { cn } from "./ui";
import { honorific, type Lang } from "@/lib/i18n";

type L3 = Record<"uz" | "ru" | "en", string>;
interface Step {
  icon: React.ElementType;
  color: string;
  title: L3;
  body: L3;
  example?: L3;
  href?: string;
  roles?: string[];
}

const STEPS: Step[] = [
  {
    icon: Landmark,
    color: "bg-brand-700",
    title: { uz: "Kuaf Hisobchi AI ga xush kelibsiz, {h}!", ru: "Добро пожаловать в Kuaf Hisobchi AI, {h}!", en: "Welcome to Kuaf Hisobchi AI, {h}!" },
    body: {
      uz: "Tashkilotning barcha pullari bitta bank hisobiga tushadi. Biz uni ichkarida budjetlarga bo'lamiz va har bir so'mni kuzatamiz: qayerdan keldi, qaysi budjetga tushdi, nimaga sarflandi, qancha qoldi.",
      ru: "Все деньги организации приходят на один банковский счёт. Мы делим их на бюджеты и отслеживаем каждый сум: откуда пришёл, в какой бюджет попал, на что потрачен и сколько осталось.",
      en: "All of the organisation's money lands in one bank account. We split it into budgets and track every so'm: where it came from, which budget it went to, what it paid for and what is left.",
    },
    example: { uz: "1 daqiqalik qo'llanma — 6 qadam", ru: "Обзор за 1 минуту — 6 шагов", en: "1-minute tour — 6 steps" },
  },
  {
    icon: ArrowDownToLine,
    color: "bg-emerald-600",
    title: { uz: "1. Daromadlar — pul qayerdan keladi", ru: "1. Доходы — откуда деньги", en: "1. Income — where money comes from" },
    body: {
      uz: "Har bir tushum o'z manbasi bilan yoziladi (asosiy faoliyat, ijara, qo'shimcha xizmatlar…). Tizim uni taqsimot qoidalari bo'yicha budjetlarga avtomatik bo'ladi.",
      ru: "Каждое поступление записывается со своим источником (основная деятельность, аренда, доп. услуги…). Система автоматически делит его по бюджетам по правилам распределения.",
      en: "Every payment is recorded with its source (core activity, rent, extra services…). The system splits it into budgets automatically using the allocation rules.",
    },
    example: { uz: "700 mln asosiy faoliyatdan → 55% Ish haqi, 10% O'quv jarayoni, 10% Zaxira fondi, …", ru: "700 млн от основной деятельности → 55% Ish haqi (зарплата), 10% O'quv jarayoni, 10% Zaxira fondi, …", en: "700M from core activity → 55% Payroll, 10% Teaching, 10% Reserve, …" },
    href: "/income",
    roles: ["director", "accountant"],
  },
  {
    icon: Wallet,
    color: "bg-sky-600",
    title: { uz: "2. Budjetlar — pul qayerda turibdi", ru: "2. Бюджеты — где лежат деньги", en: "2. Budgets — where money sits" },
    body: {
      uz: "Har bir budjetda: qoldiq (hozir bor pul), oylik reja (shu oyda sarflash mumkin bo'lgan limit) va ijro % (rejaning qancha qismi sarflandi). Yashil — yaxshi, sariq — 80% dan oshdi, qizil — rejadan oshib ketdi.",
      ru: "У каждого бюджета: остаток (деньги сейчас), месячный план (лимит расходов на месяц) и исполнение % (сколько плана потрачено). Зелёный — норма, жёлтый — больше 80%, красный — план превышен.",
      en: "Each budget shows: balance (money available now), monthly plan (this month's spending limit) and execution % (how much of the plan is spent). Green is fine, amber is over 80%, red is over plan.",
    },
    href: "/funds",
  },
  {
    icon: Receipt,
    color: "bg-amber-500",
    title: { uz: "3. Xarajatlar — so'rov → tasdiq → kuzatuv", ru: "3. Расходы — заявка → одобрение → след", en: "3. Expenses — request → approve → trace" },
    body: {
      uz: "Bo'lim rahbari so'rov yuboradi (saytdan, Telegramdan yoki chek rasmidan). Direktor bir tugma bilan tasdiqlaydi. Keyin «Qaysi pul to'ladi?» tugmasi xarajat qaysi manbalar hisobidan to'langanini ko'rsatadi.",
      ru: "Руководитель отдела отправляет заявку (на сайте, в Telegram или фото чека). Директор одобряет одной кнопкой. Кнопка «Какие деньги заплатили?» показывает, из каких источников оплачен расход.",
      en: "A department head sends a request (web, Telegram or a receipt photo). The director approves with one tap. Then “Which money paid?” shows which income sources funded the expense.",
    },
    example: { uz: "25 mln tadbir → 63% asosiy faoliyat, 28% qo'shimcha xizmat, 9% ijara", ru: "25 млн мероприятие → 63% основная деятельность, 28% доп. услуги, 9% аренда", en: "25M event → 63% core activity, 28% extra services, 9% rent" },
    href: "/expenses",
  },
  {
    icon: Sparkles,
    color: "bg-violet-600",
    title: { uz: "4. AI yordamchi — so'rang yoki buyuring", ru: "4. AI-помощник — спросите или поручите", en: "4. AI assistant — ask or instruct" },
    body: {
      uz: "AI har qanday savolga real raqamlar bilan javob beradi. U ishni ham qila oladi: xarajat so'rovi yaratish, daromad kiritish, so'rovni tasdiqlash — lekin har doim avval sizga ko'rsatadi, siz «Tasdiqlash» ni bosmaguningizcha hech narsa o'zgarmaydi.",
      ru: "AI отвечает на любые вопросы реальными цифрами. Он умеет и действовать: создать заявку, внести доход, одобрить заявку — но всегда сначала показывает вам, ничего не меняется, пока вы не нажмёте «Подтвердить».",
      en: "The AI answers any question with real numbers. It can also do the work — create an expense request, record income, approve a request — but it always shows you first; nothing changes until you press “Confirm”.",
    },
    example: { uz: "«Tadbirlar budjetidan Nur Servisga 5 mln so'rov yarat»", ru: "«Создай заявку на 5 млн из бюджета Мероприятия для Nur Servis»", en: "“Create a 5M request from the Events budget to Nur Servis”" },
    href: "/ai",
  },
  {
    icon: ShieldCheck,
    color: "bg-rose-600",
    title: { uz: "5. Xavfsizlik va Telegram", ru: "5. Безопасность и Telegram", en: "5. Security and Telegram" },
    body: {
      uz: "Har bir yozuv zanjir-xesh bilan himoyalangan: kimdir bazada raqamni o'zgartirsa, tizim darhol qaysi yozuv buzilganini ko'rsatadi. Xavfsizlik sahifasida 2FA ni yoqing va Telegram botni ulang — so'rovlarni telefondan tasdiqlaysiz.",
      ru: "Каждая запись защищена хеш-цепочкой: если кто-то изменит число в базе, система сразу покажет, какая запись подделана. На странице «Безопасность» включите 2FA и подключите Telegram-бот, чтобы одобрять заявки с телефона.",
      en: "Every record is protected by a hash chain: if someone edits a number in the database, the system shows exactly which record was changed. On the Security page turn on 2FA and connect the Telegram bot to approve requests from your phone.",
    },
    href: "/security",
  },
];

const pick = (l: L3, lang: Lang) => (lang === "ru" ? l.ru : lang === "en" ? l.en : l.uz);

export function Onboarding() {
  const { me, lang } = useApp();
  const key = `kh_onboarded_v1_${me.user.id}`;
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const steps = STEPS.filter((s) => !s.roles || s.roles.includes(me.user.role));

  useEffect(() => {
    if (!localStorage.getItem(key)) setOpen(true);
    const reopen = () => {
      setI(0);
      setOpen(true);
    };
    window.addEventListener("kh:onboarding", reopen);
    return () => window.removeEventListener("kh:onboarding", reopen);
  }, [key]);

  const close = () => {
    localStorage.setItem(key, "1");
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        localStorage.setItem(key, "1");
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, key]);

  if (!open) return null;
  const s = steps[i];
  const last = i === steps.length - 1;
  const h = honorific(me.user.role, lang);
  const L = {
    skip: pick({ uz: "O'tkazib yuborish", ru: "Пропустить", en: "Skip" }, lang),
    back: pick({ uz: "Orqaga", ru: "Назад", en: "Back" }, lang),
    next: pick({ uz: "Keyingi", ru: "Далее", en: "Next" }, lang),
    start: pick({ uz: "Boshlash", ru: "Начать", en: "Get started" }, lang),
    open: pick({ uz: "Sahifani ochish", ru: "Открыть страницу", en: "Open page" }, lang),
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="fade-up w-full max-w-lg overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="relative flex items-center gap-4 px-6 pb-2 pt-6">
          <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white", s.color)}>
            <s.icon size={24} />
          </div>
          <div className="text-[12px] font-medium text-muted">
            {i + 1} / {steps.length}
          </div>
          <button onClick={close} className="absolute right-4 top-4 rounded-lg p-2 text-muted hover:bg-slate-100" aria-label={L.skip}>
            <X size={18} />
          </button>
        </div>
        <div className="px-6 pb-2">
          <h2 className="text-xl font-semibold tracking-tight">{pick(s.title, lang).replace("{h}", h)}</h2>
          <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600">{pick(s.body, lang)}</p>
          {s.example && <div className="mt-3 rounded-xl bg-brand-50 px-3.5 py-2.5 text-[13px] font-medium text-brand-800">💡 {pick(s.example, lang)}</div>}
          {s.href && (
            <Link href={s.href} onClick={close} className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:underline">
              {L.open} <ChevronRight size={14} />
            </Link>
          )}
        </div>
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {steps.map((_, k) => (
            <button key={k} onClick={() => setI(k)} aria-label={`${k + 1}`} className={cn("h-1.5 rounded-full transition-all", k === i ? "w-6 bg-brand-700" : "w-1.5 bg-slate-200")} />
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-line px-6 py-4 pb-[max(env(safe-area-inset-bottom),16px)]">
          {i === 0 ? (
            <button onClick={close} className="text-[13px] font-medium text-muted hover:text-ink">{L.skip}</button>
          ) : (
            <button onClick={() => setI(i - 1)} className="inline-flex items-center gap-1 text-[13px] font-medium text-muted hover:text-ink"><ChevronLeft size={14} />{L.back}</button>
          )}
          <button
            onClick={() => (last ? close() : setI(i + 1))}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-brand-800"
          >
            {last ? <><Send size={15} /> {L.start}</> : <>{L.next} <ChevronRight size={15} /></>}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Small "?" button that reopens the tour. */
export function HelpButton() {
  return (
    <button
      onClick={() => window.dispatchEvent(new Event("kh:onboarding"))}
      className="rounded-lg p-2 text-muted hover:bg-slate-100 hover:text-ink"
      aria-label="Qo'llanma"
      title="Qo'llanma"
    >
      <HelpCircle size={17} />
    </button>
  );
}
