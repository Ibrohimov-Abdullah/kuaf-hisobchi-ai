"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";

declare global {
  interface Window {
    Telegram?: { WebApp: { initData: string; ready: () => void; expand: () => void; setHeaderColor?: (c: string) => void; colorScheme?: string } };
  }
}

// Telegram Mini App entry: Telegram signs initData with the bot token, the server verifies it (HMAC-SHA256).
export default function TelegramEntry() {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "not_linked" | "error" | "no_tg">("loading");

  const start = async () => {
    const wa = window.Telegram?.WebApp;
    if (!wa?.initData) {
      setState("no_tg");
      return;
    }
    wa.ready();
    wa.expand();
    wa.setHeaderColor?.("#ffffff");
    try {
      const res = await fetch("/api/tg/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ initData: wa.initData }), credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        setState(data.error === "not_linked" ? "not_linked" : "error");
        return;
      }
      sessionStorage.setItem("kh_token", data.token);
      sessionStorage.setItem("kh_tg", "1");
      router.replace("/");
    } catch {
      setState("error");
    }
  };

  useEffect(() => {
    const id = setTimeout(() => window.Telegram?.WebApp && start(), 50);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" onLoad={start} />
      <img src="/brand/logo-192.png" alt="" className="h-14 w-14" />
      {state === "loading" && <div className="h-7 w-7 animate-spin rounded-full border-[3px] border-brand-100 border-t-brand-700" />}
      {state === "not_linked" && (
        <p className="max-w-xs text-[15px]">🔒 Telegram hisobingiz ulanmagan. Saytga kiring → <b>Xavfsizlik</b> → <b>Telegramni ulash</b>.</p>
      )}
      {state === "error" && <p className="text-[15px]">❗ Kirishda xatolik. Ilovani qayta oching.</p>}
      {state === "no_tg" && (
        <p className="max-w-xs text-[15px]">
          Bu sahifa Telegram ichida ochiladi. Brauzerdan <a className="font-semibold text-brand-700" href="/login">bu yerdan kiring</a>.
        </p>
      )}
    </div>
  );
}
