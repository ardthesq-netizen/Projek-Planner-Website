"use client";

import { useEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check as CheckIcon, Info, Trash2, X } from "lucide-react";
import { dismissToast, useToasts } from "@/lib/store";
import { COLORS, COLOR_LABEL, colorVar } from "@/lib/types";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

// ---------- Tombol ----------

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "accent" | "outline" | "ghost";
  size?: "sm" | "md";
};

const BTN_VARIANT = {
  primary: "bg-ink text-bg hover:opacity-90",
  accent: "bg-accent text-accent-ink hover:brightness-110",
  outline: "border border-line bg-surface text-ink hover:bg-sunken",
  ghost: "text-muted hover:bg-sunken hover:text-ink",
};

export function Button({ variant = "outline", size = "md", className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "h-9 px-3.5 text-[13px]" : "h-11 px-5 text-sm",
        BTN_VARIANT[variant],
        className,
      )}
      {...props}
    />
  );
}

export function IconButton({
  label,
  className,
  children,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-sunken hover:text-ink active:scale-95 disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Hapus dua langkah: klik pertama meminta konfirmasi, klik kedua menghapus. */
export function DeleteButton({ onDelete, label = "Hapus" }: { onDelete: () => void; label?: string }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);
  return (
    <button
      type="button"
      onClick={() => {
        if (armed) return onDelete();
        setArmed(true);
        timer.current = window.setTimeout(() => setArmed(false), 3500);
      }}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium transition active:scale-[0.98]",
        armed ? "bg-danger text-bg" : "text-danger hover:bg-danger/10",
      )}
    >
      <Trash2 className="size-4" aria-hidden />
      {armed ? "Klik lagi untuk menghapus" : label}
    </button>
  );
}

// ---------- Centang bulat ----------

export function Check({
  checked,
  onChange,
  label,
  color,
  size = 22,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  color?: string;
  size?: number;
  disabled?: boolean;
}) {
  const c = color ?? "var(--good)";
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className="relative grid shrink-0 place-items-center rounded-full border-[1.5px] transition before:absolute before:-inset-2.5 before:content-[''] hover:scale-110 active:scale-95"
      style={{
        width: size,
        height: size,
        borderColor: checked ? c : "var(--faint)",
        background: checked ? c : "transparent",
        color: "var(--surface)",
      }}
    >
      {checked && <CheckIcon className="anim-tick" style={{ width: size * 0.6, height: size * 0.6 }} strokeWidth={3.2} aria-hidden />}
    </button>
  );
}

// ---------- Modal ----------

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="anim-fade absolute inset-0 bg-black/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "anim-pop relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[1.75rem] border border-line bg-surface shadow-[0_30px_80px_-20px_rgba(0,0,0,0.5)] sm:rounded-[1.75rem]",
          wide ? "sm:max-w-2xl" : "sm:max-w-lg",
        )}
      >
        <header className="flex items-center justify-between gap-4 px-5 pt-4 pb-2 sm:px-6 sm:pt-5">
          <h2 className="font-display text-[1.35rem] leading-tight">{title}</h2>
          <IconButton label="Tutup" onClick={onClose} className="-mr-2">
            <X className="size-5" aria-hidden />
          </IconButton>
        </header>
        <div className="overflow-y-auto px-5 pt-2 pb-5 sm:px-6 sm:pb-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// ---------- Formulir ----------

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Warna" className="flex flex-wrap gap-1">
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={COLOR_LABEL[c]}
          title={COLOR_LABEL[c]}
          onClick={() => onChange(c)}
          className="grid size-9 place-items-center rounded-full transition hover:scale-110"
        >
          <span
            className="block size-6 rounded-full transition"
            style={{
              background: colorVar(c),
              boxShadow: value === c ? `0 0 0 2px var(--surface), 0 0 0 4px ${colorVar(c)}` : "none",
            }}
          />
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  full,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  label: string;
  full?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex rounded-full bg-sunken p-1", full && "flex w-full")}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition",
            full && "flex-1",
            value === o.value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------- Tata letak halaman ----------

export function Section({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("card p-4 sm:p-5", className)}>
      <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <h2 className="font-display text-[1.15rem] leading-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="anim-rise mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 sm:mb-8">
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-1.5 font-display text-[2rem] leading-[1.1] tracking-[-0.01em] text-balance sm:text-[2.6rem]">
          {title}
        </h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
  action,
  compact,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center text-center", compact ? "px-4 py-6" : "px-6 py-14")}>
      <div className="grid size-12 place-items-center rounded-full bg-sunken text-muted [&>svg]:size-5">{icon}</div>
      <p className={cn("mt-3 font-display", compact ? "text-base" : "text-xl")}>{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-pretty text-muted">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-center px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-danger/10 text-danger">
        <AlertTriangle className="size-5" aria-hidden />
      </div>
      <p className="mt-3 font-display text-xl">Data belum bisa dimuat</p>
      <p className="mt-1 max-w-sm text-sm text-muted">{message}</p>
      <Button className="mt-4" onClick={onRetry}>
        Coba lagi
      </Button>
    </div>
  );
}

export function SkeletonBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Memuat">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton h-14" style={{ opacity: 1 - i * 0.15 }} />
      ))}
    </div>
  );
}

export function Ring({
  value,
  size = 64,
  stroke = 6,
  color = "var(--accent)",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sunken)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(0.2,0.7,0.2,1)" }}
        />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}

export function Bar({ value, color = "var(--accent)", className }: { value: number; color?: string; className?: string }) {
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-sunken", className)}>
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }}
      />
    </div>
  );
}

// ---------- Toast ----------

export function Toaster() {
  const toasts = useToasts();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.kind === "error" ? "alert" : "status"}
          className="anim-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink py-2.5 pr-2 pl-4 text-sm text-bg shadow-xl"
        >
          {t.kind === "error" ? (
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
          ) : t.kind === "success" ? (
            <CheckIcon className="size-4 shrink-0" aria-hidden />
          ) : (
            <Info className="size-4 shrink-0" aria-hidden />
          )}
          <span className="min-w-0 flex-1">{t.message}</span>
          <button
            type="button"
            aria-label="Tutup pemberitahuan"
            onClick={() => dismissToast(t.id)}
            className="grid size-8 shrink-0 place-items-center rounded-full opacity-70 hover:opacity-100"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
