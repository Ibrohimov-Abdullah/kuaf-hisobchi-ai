"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, ArrowDownToLine, Wallet, Receipt, FileSpreadsheet, Sparkles, LineChart, ShieldCheck, LogOut, ChevronLeft, ChevronRight,
} from "lucide-react";
import { AppProvider, useApp, api } from "@/components/app-context";
import { cn } from "@/components/ui";
import { LANGS, LANG_LABEL, LANG_FULL, monthLabel, type TKey } from "@/lib/i18n";
import { useCyrillicDom } from "@/components/cyrillic";
import { Onboarding, HelpButton } from "@/components/onboarding";

const NAV: { href: string; key: TKey; icon: React.ElementType; roles?: string[] }[] = [
  { href: "/", key: "nav_dashboard", icon: LayoutDashboard },
  { href: "/expenses", key: "nav_expenses", icon: Receipt },
  { href: "/ai", key: "nav_ai", icon: Sparkles },
  { href: "/income", key: "nav_income", icon: ArrowDownToLine, roles: ["director", "accountant"] },
  { href: "/funds", key: "nav_funds", icon: Wallet },
  { href: "/import", key: "nav_import", icon: FileSpreadsheet, roles: ["director", "accountant"] },
  { href: "/reports", key: "nav_reports", icon: LineChart },
  { href: "/security", key: "nav_security", icon: ShieldCheck },
];

function MonthPicker() {
  const { month, setMonth, lang } = useApp();
  const shift = (d: number) => {
    const [y, m] = month.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + d, 1));
    setMonth(dt.toISOString().slice(0, 7));
  };
  const label = monthLabel(month, lang);
  return (
    <div className="flex items-center rounded-xl border border-line bg-white">
      <button onClick={() => shift(-1)} className="rounded-l-xl p-2 text-muted hover:bg-slate-50" aria-label="prev"><ChevronLeft size={16} /></button>
      <span className="min-w-24 px-1 text-center text-[13px] font-medium capitalize sm:min-w-28">{label}</span>
      <button onClick={() => shift(1)} className="rounded-r-xl p-2 text-muted hover:bg-slate-50" aria-label="next"><ChevronRight size={16} /></button>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { me, t, lang, setLang, inTelegram } = useApp();
  const path = usePathname();
  const router = useRouter();
  const nav = NAV.filter((n) => !n.roles || n.roles.includes(me.user.role));
  const roleLabel = t(`role_${me.user.role}` as TKey);
  useCyrillicDom(lang === "uzc");

  const logout = async () => {
    await api("/api/auth/logout", { body: {} }).catch(() => {});
    sessionStorage.removeItem("kh_token");
    router.replace("/login");
  };

  return (
    <div key={lang === "uzc" ? "cyr" : "lat"} className="flex min-h-screen">
      <Onboarding />
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-white lg:flex">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <img src="/brand/logo-192.png" alt="" className="h-9 w-9" />
          <div>
            <div className="text-[15px] font-bold leading-tight tracking-tight">Kuaf Hisobchi <span className="text-brand-700">AI</span></div>
            <div className="text-[11px] text-muted">Moliyaviy oqimlar nazorati</div>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {nav.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition", active ? "bg-brand-50 text-brand-800" : "text-slate-600 hover:bg-slate-50 hover:text-ink")}>
                <n.icon size={18} strokeWidth={active ? 2.3 : 1.8} />
                <span className="flex-1">{t(n.key)}</span>
                {n.href === "/expenses" && me.pending > 0 && me.user.role === "director" && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-semibold text-white">{me.pending}</span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line p-4">
          <div className="mb-3 flex gap-1">
            {LANGS.map((l) => (
              <button key={l} onClick={() => setLang(l)} title={LANG_FULL[l]} data-latin className={cn("flex-1 rounded-lg py-1 text-[12px] font-semibold", l === lang ? "bg-ink text-white" : "text-muted hover:bg-slate-100")}>{LANG_LABEL[l]}</button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-[13px] font-bold text-brand-800">
              {me.user.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold">{me.user.name}</div>
              <div className="truncate text-[12px] text-muted">{roleLabel}</div>
            </div>
            <button onClick={logout} title={t("logout")} className="rounded-lg p-2 text-muted hover:bg-slate-100 hover:text-ink"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-white/85 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <img src="/brand/logo-192.png" alt="" className="h-8 w-8" />
            <span className="hidden text-[15px] font-bold sm:inline">Kuaf <span className="text-brand-700">AI</span></span>
          </div>
          <div className="hidden text-[13px] text-muted lg:block">{t("tagline")}</div>
          <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
            <HelpButton />
            <MonthPicker />
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as typeof lang)}
              aria-label="Til"
              data-latin
              className="rounded-lg border border-line bg-white px-1.5 py-1.5 text-[12px] font-semibold lg:hidden"
            >
              {LANGS.map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}
            </select>
            {!inTelegram && (
              <button onClick={logout} className="rounded-lg p-2 text-muted hover:bg-slate-100 lg:hidden" aria-label="logout"><LogOut size={16} /></button>
            )}
          </div>
        </header>
        <main className="flex-1 px-4 pb-28 pt-5 sm:px-6 lg:pb-10">{children}</main>
      </div>

      {/* Bottom nav (mobile + Telegram Mini App) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-white/95 px-1 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 backdrop-blur lg:hidden">
        {nav.filter((n) => ["/", "/expenses", "/ai", "/funds", "/security"].includes(n.href)).map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} className={cn("relative flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[10.5px] font-medium", active ? "text-brand-700" : "text-slate-500")}>
              <n.icon size={20} strokeWidth={active ? 2.3 : 1.8} />
              <span className="truncate">{t(n.key)}</span>
              {n.href === "/expenses" && me.pending > 0 && me.user.role === "director" && <span className="absolute right-[22%] top-0 h-2 w-2 rounded-full bg-rose-500" />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <Shell>{children}</Shell>
    </AppProvider>
  );
}
