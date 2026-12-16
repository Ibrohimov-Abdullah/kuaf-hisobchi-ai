"use client";
import { useEffect, useState } from "react";
import { som, somShort, flagText, type Lang } from "@/lib/i18n";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ className, children, title, action }: { className?: string; children: React.ReactNode; title?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className={cn("card p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-[15px] font-semibold text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Button({
  children, onClick, variant = "primary", type = "button", disabled, loading, className, size = "md",
}: {
  children: React.ReactNode; onClick?: () => void; variant?: "primary" | "ghost" | "danger" | "soft" | "outline";
  type?: "button" | "submit"; disabled?: boolean; loading?: boolean; className?: string; size?: "sm" | "md";
}) {
  const v = {
    primary: "bg-brand-700 text-white hover:bg-brand-800 shadow-sm",
    soft: "bg-brand-50 text-brand-800 hover:bg-brand-100",
    ghost: "text-muted hover:bg-slate-100 hover:text-ink",
    outline: "border border-line bg-white text-ink hover:bg-slate-50",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
  }[variant];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "px-3 py-1.5 text-[13px]" : "px-4 py-2.5 text-[14px]",
        v,
        className,
      )}
    >
      {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

export function Money({ value, lang = "uz", short, className }: { value: number; lang?: Lang; short?: boolean; className?: string }) {
  return <span className={cn("num whitespace-nowrap", className)}>{short ? somShort(value, lang) : som(value, lang)}</span>;
}

export function Stat({ label, value, hint, tone = "default", icon }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "default" | "brand" | "warn"; icon?: React.ReactNode }) {
  return (
    <div className={cn("card p-4 sm:p-5", tone === "brand" && "border-brand-700 bg-brand-700 text-white", tone === "warn" && "border-amber-200 bg-amber-50")}>
      <div className={cn("flex items-center gap-2 text-[13px] font-medium", tone === "brand" ? "text-brand-100" : "text-muted")}>
        {icon}
        {label}
      </div>
      <div className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">{value}</div>
      {hint && <div className={cn("mt-1 text-[12px]", tone === "brand" ? "text-brand-100" : "text-muted")}>{hint}</div>}
    </div>
  );
}

export function Progress({ pct, status }: { pct: number; status?: "ok" | "warn" | "over" }) {
  const color = status === "over" ? "bg-rose-500" : status === "warn" ? "bg-amber-500" : "bg-brand-600";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={cn("h-full rounded-full transition-all duration-700", color)} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

export function Badge({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "green" | "amber" | "red" | "blue" | "brand" }) {
  const c = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    red: "bg-rose-50 text-rose-700 ring-rose-200",
    blue: "bg-blue-50 text-blue-700 ring-blue-200",
    brand: "bg-brand-50 text-brand-800 ring-brand-100",
  }[tone];
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium ring-1 ring-inset ring-transparent", c)}>{children}</span>;
}

export function Flags({ flags, lang }: { flags: { code: string; level: string; data: Record<string, unknown> }[]; lang: Lang }) {
  if (!flags?.length) return null;
  return (
    <ul className="space-y-1.5">
      {flags.map((f, i) => (
        <li
          key={i}
          className={cn(
            "flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-[13px]",
            f.level === "danger" ? "bg-rose-50 text-rose-800" : f.level === "warn" ? "bg-amber-50 text-amber-900" : "bg-blue-50 text-blue-800",
          )}
        >
          <span className="mt-0.5">{f.level === "danger" ? "⛔" : f.level === "warn" ? "⚠️" : "ℹ️"}</span>
          <span>{flagText(lang, f)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        className={cn("fade-up max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-slate-100" aria-label="close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line py-10 text-center text-[14px] text-muted">{children}</div>;
}

export function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null;
  return <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[14px] text-rose-700">{error}</div>;
}

/** Tiny safe markdown renderer (bold, headings, bullet/numbered lists, paragraphs). No HTML injection. */
export function Markdown({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const inline = (s: string, k: string | number) => {
    const parts = s.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={k}>
        {parts.map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>))}
      </span>
    );
  };
  const flush = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{inline(it, i)}</li>);
    out.push(list.ordered ? <ol key={out.length}>{items}</ol> : <ul key={out.length}>{items}</ul>);
    list = null;
  };
  lines.forEach((raw) => {
    const l = raw.trimEnd();
    const bullet = l.match(/^\s*[-*•]\s+(.*)$/);
    const num = l.match(/^\s*\d+[.)]\s+(.*)$/);
    const head = l.match(/^#{1,4}\s+(.*)$/);
    if (bullet || num) {
      const ordered = !!num;
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? num)![1]);
      return;
    }
    flush();
    if (head) out.push(<h3 key={out.length}>{inline(head[1].replace(/\*\*/g, ""), 0)}</h3>);
    else if (l.trim() === "---") out.push(<hr key={out.length} className="my-3 border-line" />);
    else if (l.trim()) out.push(<p key={out.length}>{inline(l, 0)}</p>);
  });
  flush();
  return <div className="md text-[14px] leading-relaxed text-slate-700">{out}</div>;
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fn()
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, loading, reload: () => setTick((x) => x + 1), setData };
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-slate-200/70", className)} />;
}
