"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Lock, KeyRound, Fingerprint } from "lucide-react";
import { api } from "@/components/app-context";
import { Button, ErrorNote } from "@/components/ui";

const DEMO = [
  { email: "direktor@kuaf.uz", role: "Direktor" },
  { email: "buxgalter@kuaf.uz", role: "Buxgalter" },
  { email: "tadbir@kuaf.uz", role: "Bo'lim rahbari" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"pw" | "2fa">("pw");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (step === "pw") {
        const r = await api<{ need2fa?: boolean }>("/api/auth/login", { body: { email, password } });
        if (r.need2fa) {
          setStep("2fa");
          return;
        }
      } else {
        await api("/api/auth/2fa", { body: { code } });
      }
      sessionStorage.removeItem("kh_token");
      router.replace("/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-900 p-12 text-white lg:flex lg:flex-col">
        <svg className="absolute inset-0 h-full w-full opacity-20" viewBox="0 0 600 800" preserveAspectRatio="none">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={i} d={`M-20 ${380 + i * 6} C 150 ${380 + i * 6}, 200 ${120 + i * 110}, 620 ${120 + i * 110}`} stroke="#5eead4" strokeWidth={2 + (i % 3)} fill="none" />
          ))}
        </svg>
        <div className="relative flex items-center gap-3">
          <img src="/brand/logo-192.png" alt="" className="h-11 w-11" />
          <div className="text-xl font-bold">Kuaf Hisobchi AI</div>
        </div>
        <div className="relative mt-auto max-w-md">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">Bitta hisobvaraq — har bir so&apos;m kuzatuvda.</h1>
          <p className="mt-4 text-[15px] leading-relaxed text-brand-100">
            Qayerdan qancha daromad keldi, qaysi budjetga taqsimlandi, qaysi xarajat qaysi manbadan to&apos;landi va qancha qoldi — bir qarashda.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 text-[13px]">
            {[
              [Lock, "AES-256 shifrlash"],
              [Fingerprint, "Argon2id parollar"],
              [KeyRound, "2FA (TOTP)"],
              [ShieldCheck, "HMAC hash-zanjir"],
            ].map(([Icon, label], i) => {
              const I = Icon as React.ElementType;
              return (
                <div key={i} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 backdrop-blur">
                  <I size={16} className="text-brand-100" />
                  {label as string}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="fade-up w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img src="/brand/logo-192.png" alt="" className="h-10 w-10" />
            <div className="text-lg font-bold">Kuaf Hisobchi AI</div>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">{step === "pw" ? "Tizimga kirish" : "Ikki bosqichli tasdiq"}</h2>
          <p className="mt-1 text-[14px] text-muted">
            {step === "pw" ? "Tashkilot hisobingiz bilan kiring" : "Authenticator ilovasidagi 6 xonali kodni kiriting"}
          </p>
          <div className="mt-6 space-y-4">
            {step === "pw" ? (
              <>
                <div>
                  <label className="label" htmlFor="email">Email</label>
                  <input id="email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div>
                  <label className="label" htmlFor="pw">Parol</label>
                  <input id="pw" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
              </>
            ) : (
              <input
                className="input text-center text-2xl tracking-[0.5em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="••••••"
              />
            )}
            <ErrorNote error={error} />
            <Button type="submit" loading={loading} className="w-full">
              {step === "pw" ? "Kirish" : "Tasdiqlash"}
            </Button>
          </div>
          {step === "pw" && (
            <div className="mt-8 rounded-2xl border border-dashed border-line p-4">
              <div className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Demo hisoblar</div>
              <div className="space-y-1">
                {DEMO.map((d) => (
                  <button key={d.email} type="button" onClick={() => setEmail(d.email)} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-slate-50">
                    <span className="font-medium">{d.email}</span>
                    <span className="text-muted">{d.role}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 text-[12px] text-muted">Parol README faylida.</div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
