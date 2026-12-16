"use client";
import { useState } from "react";
import { ShieldCheck, ShieldAlert, Link2, KeyRound, Lock, Fingerprint, Bot, ScrollText, Server, Users, Send, LogOut } from "lucide-react";
import { useApp, api } from "@/components/app-context";
import { Card, Button, Badge, ErrorNote, useAsync, Skeleton, cn } from "@/components/ui";
import { fmtDate, som } from "@/lib/i18n";

interface Verify {
  ledger: { ok: boolean; checked: number; brokenAt: number | null; reason: string | null; ms: number };
  audit: { ok: boolean; checked: number; brokenAt: number | null };
  broken: { id: number; ts: string; kind: string; amount: number; description: string; fund: string } | null;
  sample: { ledger_id: number; counterparty_in_db: string; counterparty_real: string; hash: string; prev_hash: string; password_hash_in_db: string; name_in_db: string } | null;
}

const LAYERS = [
  { icon: Fingerprint, title: "Argon2id parollar", text: "Parol hech qachon ochiq saqlanmaydi. Argon2id — xotira talab qiladigan hash, GPU bilan buzish juda qimmat." },
  { icon: KeyRound, title: "2FA (TOTP)", text: "Google Authenticator / Authy kodi. Parol o'g'irlansa ham kirib bo'lmaydi." },
  { icon: Lock, title: "AES-256-GCM shifrlash", text: "Kontragent va xodim ismlari bazada shifrlangan. Kalit bazada emas, serverda." },
  { icon: Link2, title: "HMAC hash-zanjir", text: "Har bir moliyaviy yozuv oldingisiga bog'langan. Bitta raqam o'zgarsa — zanjir uziladi." },
  { icon: ScrollText, title: "Audit jurnali", text: "Kim, qachon, qayerdan, nima qildi. Jurnal ham zanjirlangan — izsiz o'chirib bo'lmaydi." },
  { icon: Users, title: "Rollar (RBAC)", text: "Direktor, buxgalter, bo'lim rahbari. Rahbar faqat o'z budjetini ko'radi — AI ham." },
  { icon: Bot, title: "AI maxfiyligi", text: "Ismlar, karta va hisob raqamlari AI ga yuborilishidan oldin yashiriladi. AI faqat o'qiydi." },
  { icon: Server, title: "Server va tarmoq", text: "HTTPS/HSTS, CSP, httpOnly cookie, brute-force cheklovi, SQL-injection'dan himoya, Docker bilan mahalliy serverga ko'chirish." },
];

export default function SecurityPage() {
  const { t, lang, me, refreshMe } = useApp();
  const v = useAsync(() => api<Verify>("/api/security"), []);
  const canAudit = me.user.role !== "head";
  const auditLog = useAsync(() => (canAudit ? api<{ id: number; ts: string; action: string; user: string; ip: string; hash: string; details: Record<string, unknown> }[]>("/api/audit") : Promise.resolve([])), []);
  const d = v.data;

  return (
    <div className="fade-up mx-auto max-w-6xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">{t("nav_security")}</h1>

      <Card
        className={cn(d && !d.ledger.ok && "border-rose-300 ring-4 ring-rose-100")}
        title={t("integrity")}
        action={<Button size="sm" onClick={() => { v.reload(); auditLog.reload(); }} loading={v.loading}><ShieldCheck size={15} /> {t("verify_now")}</Button>}
      >
        {!d ? <Skeleton className="h-24" /> : (
          <div className="grid gap-4 md:grid-cols-2">
            <div className={cn("rounded-2xl p-4", d.ledger.ok ? "bg-emerald-50" : "bg-rose-50")}>
              <div className="flex items-center gap-3">
                {d.ledger.ok ? <ShieldCheck size={34} className="text-emerald-600" /> : <ShieldAlert size={34} className="animate-pulse text-rose-600" />}
                <div>
                  <div className={cn("font-semibold", d.ledger.ok ? "text-emerald-900" : "text-rose-800")}>{d.ledger.ok ? t("chain_ok") : `${t("chain_broken")}: #${d.ledger.brokenAt}`}</div>
                  <div className="text-[13px] text-muted">Moliyaviy daftar: {d.ledger.checked} ta yozuv · {d.ledger.ms} ms</div>
                </div>
              </div>
              {d.broken && (
                <div className="mt-3 rounded-xl bg-white p-3 text-[13px]">
                  <div className="font-semibold text-rose-700">O&apos;zgartirilgan yozuv #{d.broken.id}</div>
                  <div>{fmtDate(d.broken.ts, lang)} · {d.broken.fund} · {d.broken.description}</div>
                  <div>Hozirgi summa: <b>{som(d.broken.amount, lang)}</b> — hash mos kelmaydi</div>
                  <div className="mt-1 text-muted">Yozuv ilova orqali emas, to&apos;g&apos;ridan-to&apos;g&apos;ri bazada o&apos;zgartirilgan.</div>
                </div>
              )}
            </div>
            <div className={cn("rounded-2xl p-4", d.audit.ok ? "bg-emerald-50" : "bg-rose-50")}>
              <div className="flex items-center gap-3">
                {d.audit.ok ? <ScrollText size={34} className="text-emerald-600" /> : <ShieldAlert size={34} className="text-rose-600" />}
                <div>
                  <div className={cn("font-semibold", d.audit.ok ? "text-emerald-900" : "text-rose-800")}>{d.audit.ok ? "Audit jurnali butun" : `Audit jurnali buzilgan: #${d.audit.brokenAt}`}</div>
                  <div className="text-[13px] text-muted">{d.audit.checked} ta harakat qayd etilgan</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>

      {d?.sample && (
        <Card title="Baza o'g'irlansa, xaker nimani ko'radi?">
          <div className="grid gap-3 text-[13px] md:grid-cols-2">
            <Field label="Kontragent (bazada)" value={d.sample.counterparty_in_db} mono />
            <Field label="Kontragent (ilovada, kalit bilan)" value={d.sample.counterparty_real} />
            <Field label="Sizning parolingiz (bazada)" value={d.sample.password_hash_in_db} mono />
            <Field label="Ismingiz (bazada)" value={d.sample.name_in_db} mono />
            <Field label={`Yozuv #${d.sample.ledger_id} hash`} value={d.sample.hash} mono />
            <Field label="Oldingi yozuv hash (zanjir)" value={d.sample.prev_hash} mono />
          </div>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <TwoFactor enabled={me.user.totp_enabled} onChange={refreshMe} />
        <TelegramLink linked={me.user.telegram_linked} onChange={refreshMe} />
      </div>

      <Card title="8 qatlamli himoya">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LAYERS.map((l) => (
            <div key={l.title} className="rounded-2xl border border-line p-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><l.icon size={18} /></div>
              <div className="mt-2.5 text-[14px] font-semibold">{l.title}</div>
              <div className="mt-1 text-[12.5px] leading-relaxed text-muted">{l.text}</div>
            </div>
          ))}
        </div>
      </Card>

      {canAudit && (
        <Card title={t("audit_log")}>
          {auditLog.loading ? <Skeleton className="h-40" /> : (
            <div className="-mx-5 max-h-96 overflow-auto">
              <table className="w-full min-w-[640px] text-[13px]">
                <tbody>
                  {(auditLog.data ?? []).map((a) => (
                    <tr key={a.id} className="border-b border-line/70">
                      <td className="whitespace-nowrap px-5 py-2 text-muted">{new Date(a.ts).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })}</td>
                      <td className="py-2"><Badge tone={a.action.includes("failed") ? "red" : a.action.startsWith("ai.") ? "blue" : a.action.startsWith("request.approve") ? "green" : "slate"}>{a.action}</Badge></td>
                      <td className="py-2">{a.user}</td>
                      <td className="py-2 text-muted">{a.ip}</td>
                      <td className="px-5 py-2 font-mono text-[11px] text-muted" title={a.hash}>{a.hash.slice(0, 12)}…</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className="text-[12px] text-muted">{label}</div>
      <div className={cn("mt-0.5 break-all", mono ? "font-mono text-[11.5px] text-slate-600" : "font-semibold")}>{value}</div>
    </div>
  );
}

function TwoFactor({ enabled, onChange }: { enabled: boolean; onChange: () => void }) {
  const { t } = useApp();
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const call = async (action: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ qr?: string; secret?: string }>("/api/me/2fa", { body: { action, code } });
      if (action === "setup") setSetup(r as { qr: string; secret: string });
      else {
        setSetup(null);
        setCode("");
        onChange();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title={<span className="flex items-center gap-2"><KeyRound size={17} className="text-brand-700" /> {t("twofa")}</span>} action={<Badge tone={enabled ? "green" : "slate"}>{enabled ? "Yoqilgan" : "O'chirilgan"}</Badge>}>
      {!enabled && !setup && (
        <div>
          <p className="text-[14px] text-muted">Kirishda parol + telefoningizdagi 6 xonali kod so&apos;raladi.</p>
          <Button className="mt-3" onClick={() => call("setup")} loading={busy}>{t("enable")}</Button>
        </div>
      )}
      {setup && (
        <div className="flex flex-col gap-4 sm:flex-row">
          <img src={setup.qr} alt="QR" className="h-44 w-44 rounded-xl border border-line" />
          <div className="flex-1 space-y-3">
            <p className="text-[13px] text-muted">Google Authenticator yoki Authy bilan QR kodni skanerlang, so&apos;ng kodni kiriting.</p>
            <div className="break-all rounded-lg bg-slate-50 p-2 font-mono text-[11px]">{setup.secret}</div>
            <input className="input text-center tracking-[0.4em]" inputMode="numeric" maxLength={6} placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            <Button onClick={() => call("enable")} loading={busy} disabled={code.length !== 6}>{t("verify")}</Button>
          </div>
        </div>
      )}
      {enabled && (
        <div className="flex flex-wrap items-end gap-2">
          <input className="input w-36 text-center tracking-[0.3em]" inputMode="numeric" maxLength={6} placeholder="kod" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          <Button variant="outline" onClick={() => call("disable")} loading={busy} disabled={code.length !== 6}>{t("disable")}</Button>
        </div>
      )}
      <div className="mt-3"><ErrorNote error={error} /></div>
    </Card>
  );
}

function TelegramLink({ linked, onChange }: { linked: boolean; onChange: () => void }) {
  const { t } = useApp();
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const link = async () => {
    setBusy(true);
    try {
      setUrl((await api<{ url: string }>("/api/me/telegram", { body: {} })).url);
    } finally {
      setBusy(false);
    }
  };
  const unlink = async () => {
    await api("/api/me/telegram", { method: "DELETE" });
    onChange();
  };
  const logoutAll = async () => {
    await api("/api/me/logout-all", { body: {} });
    sessionStorage.removeItem("kh_token");
    window.location.href = "/login";
  };
  return (
    <Card title={<span className="flex items-center gap-2"><Send size={17} className="text-brand-700" /> {t("telegram")}</span>} action={<Badge tone={linked ? "green" : "slate"}>{linked ? t("connected") : "—"}</Badge>}>
      {linked ? (
        <div className="flex flex-wrap gap-2">
          <a href="https://t.me/kuaf_hisobchi_bot" target="_blank" rel="noreferrer"><Button variant="soft">@kuaf_hisobchi_bot ↗</Button></a>
          <Button variant="ghost" onClick={unlink}>Uzish</Button>
        </div>
      ) : url ? (
        <div className="space-y-2">
          <p className="text-[13px] text-muted">Bir martalik havola (10 daqiqa amal qiladi):</p>
          <a href={url} target="_blank" rel="noreferrer" className="block rounded-xl bg-brand-700 px-4 py-3 text-center text-[14px] font-semibold text-white hover:bg-brand-800">Telegramda ochish ↗</a>
          <Button size="sm" variant="ghost" onClick={onChange}>Uladim — yangilash</Button>
        </div>
      ) : (
        <div>
          <p className="text-[14px] text-muted">Chek yuborish, so&apos;rovlarni bir tugma bilan tasdiqlash va ogohlantirishlar uchun.</p>
          <Button className="mt-3" onClick={link} loading={busy}>{t("connect_telegram")}</Button>
        </div>
      )}
      <div className="mt-4 border-t border-line pt-3">
        <Button size="sm" variant="ghost" onClick={logoutAll}><LogOut size={14} /> Barcha qurilmalardan chiqish</Button>
      </div>
    </Card>
  );
}
