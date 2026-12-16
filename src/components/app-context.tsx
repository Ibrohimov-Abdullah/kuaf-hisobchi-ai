"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { t as tr, type Lang, type TKey } from "@/lib/i18n";

export interface Me {
  user: { id: number; email: string; name: string; role: "director" | "accountant" | "head"; fund_id: number | null; lang: Lang; totp_enabled: boolean; telegram_linked: boolean };
  funds: { id: number; name: string; color: string }[];
  sources: { id: number; name: string; color: string }[];
  pending: number;
  bot: string | null;
  ai: boolean;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** fetch wrapper: sends the session cookie, and the Bearer token inside the Telegram Mini App */
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = typeof window !== "undefined" ? sessionStorage.getItem("kh_token") : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(path, {
    method: opts.method ?? (opts.body !== undefined || opts.form ? "POST" : "GET"),
    headers,
    credentials: "include",
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Xatolik");
  return data as T;
}

interface Ctx {
  me: Me;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: TKey, v?: Record<string, string | number>) => string;
  month: string;
  setMonth: (m: string) => void;
  refreshMe: () => Promise<void>;
  inTelegram: boolean;
  isDirector: boolean;
  canWrite: boolean;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}

function currentMonth() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" }).slice(0, 7);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [lang, setLangState] = useState<Lang>("uz");
  const [month, setMonth] = useState(currentMonth());
  const [inTelegram, setInTelegram] = useState(false);

  const refreshMe = useCallback(async () => {
    try {
      const m = await api<Me>("/api/me");
      setMe(m);
      setLangState(m.user.lang);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.replace(sessionStorage.getItem("kh_token") || window.location.search.includes("tg") ? "/tg" : "/login");
      }
    }
  }, [router]);

  useEffect(() => {
    setInTelegram(!!sessionStorage.getItem("kh_tg"));
    refreshMe();
  }, [refreshMe]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    api("/api/me/lang", { body: { lang: l } }).catch(() => {});
  }, []);

  const value = useMemo<Ctx | null>(() => {
    if (!me) return null;
    return {
      me,
      lang,
      setLang,
      t: (k, v) => tr(lang, k, v),
      month,
      setMonth,
      refreshMe,
      inTelegram,
      isDirector: me.user.role === "director",
      canWrite: me.user.role !== "head",
    };
  }, [me, lang, setLang, month, refreshMe, inTelegram]);

  if (!value) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-brand-100 border-t-brand-700" />
      </div>
    );
  }
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
