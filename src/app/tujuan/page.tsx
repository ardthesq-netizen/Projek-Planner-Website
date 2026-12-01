"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { CalendarClock, Check as CheckIcon, Minus, Pencil, Plus, Target } from "lucide-react";
import { Button, DeleteButton, EmptyState, ErrorState, Field, IconButton, Modal, PageHeader, Ring, SkeletonBlock, cn } from "@/components/ui";
import { diffDays, fmtShort, useToday } from "@/lib/dates";
import { useCollection } from "@/lib/store";
import type { Goal } from "@/lib/types";

const CATEGORIES = ["Pribadi", "Karier", "Kesehatan", "Keuangan", "Belajar", "Hubungan"];

function GoalForm({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const goals = useCollection<Goal>("goals");
  const [title, setTitle] = useState(goal?.title ?? "");
  const [description, setDescription] = useState(goal?.description ?? "");
  const [category, setCategory] = useState(goal?.category ?? "Pribadi");
  const [target, setTarget] = useState(String(goal?.target ?? 10));
  const [current, setCurrent] = useState(String(goal?.current ?? 0));
  const [unit, setUnit] = useState(goal?.unit ?? "");
  const [deadline, setDeadline] = useState(goal?.deadline ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    const t = Number(target);
    const c = Number(current || "0");
    if (!clean) return setError("Tulis dulu tujuannya.");
    if (!Number.isInteger(t) || t < 1) return setError("Target harus berupa angka bulat minimal 1.");
    if (!Number.isInteger(c) || c < 0) return setError("Progres saat ini harus berupa angka bulat, minimal 0.");
    setError("");
    setSaving(true);
    const payload = {
      title: clean,
      description,
      category: category.trim() || "Pribadi",
      target: t,
      current: c,
      unit: unit.trim(),
      deadline: deadline || null,
    };
    const ok = goal ? await goals.update(goal.id, payload) : (await goals.create(payload)) !== null;
    setSaving(false);
    if (ok) onClose();
  };

  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 9);

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Tujuan">
        <input autoFocus={!goal} className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="Mis. Baca 12 buku tahun ini" />
      </Field>
      <div>
        <span className="label">Kategori</span>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "h-9 rounded-full border px-3.5 text-[13px] transition",
                category === c ? "border-ink bg-ink text-bg" : "border-line text-muted hover:border-faint hover:text-ink",
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Sekarang">
          <input className="input" inputMode="numeric" value={current} onChange={(e) => setCurrent(digits(e.target.value))} />
        </Field>
        <Field label="Target">
          <input className="input" inputMode="numeric" value={target} onChange={(e) => setTarget(digits(e.target.value))} />
        </Field>
        <Field label="Satuan">
          <input className="input" value={unit} maxLength={20} onChange={(e) => setUnit(e.target.value)} placeholder="buku, km, %" />
        </Field>
      </div>
      <Field label="Tenggat" hint="Opsional. Kosongkan bila tidak ada batas waktu.">
        <input type="date" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      </Field>
      <Field label="Mengapa ini penting?">
        <textarea className="input min-h-20 resize-y" value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} placeholder="Alasan yang akan kamu baca saat semangat turun" />
      </Field>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {goal ? (
          <DeleteButton
            onDelete={() => {
              void goals.remove(goal.id);
              onClose();
            }}
          />
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Menyimpan…" : goal ? "Simpan" : "Tambah tujuan"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export default function GoalsPage() {
  const today = useToday();
  const goals = useCollection<Goal>("goals");
  const [modal, setModal] = useState<Goal | "new" | null>(null);

  const active = goals.data
    .filter((g) => g.current < g.target)
    .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") || a.id - b.id);
  const reached = goals.data.filter((g) => g.current >= g.target);

  const card = (g: Goal) => {
    const pct = Math.min(1, g.current / g.target);
    const done = g.current >= g.target;
    const step = g.target > 40 ? Math.max(1, Math.round(g.target / 20)) : 1;
    const left = g.deadline ? diffDays(g.deadline, today) : null;
    const set = (value: number) => void goals.update(g.id, { current: Math.max(0, Math.min(g.target, value)) });
    return (
      <article key={g.id} className="card flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-start gap-4">
          <Ring value={pct} size={68} stroke={6} color={done ? "var(--good)" : "var(--accent)"}>
            {done ? (
              <CheckIcon className="size-6 text-good" strokeWidth={2.6} aria-label="Tercapai" />
            ) : (
              <span className="num text-sm font-semibold">{Math.round(pct * 100)}%</span>
            )}
          </Ring>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{g.category}</p>
            <h2 className="mt-1 font-display text-[1.25rem] leading-tight break-words">{g.title}</h2>
            {g.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{g.description}</p>}
          </div>
          <IconButton label={`Ubah tujuan ${g.title}`} onClick={() => setModal(g)} className="-mt-1 -mr-1">
            <Pencil className="size-4" aria-hidden />
          </IconButton>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="flex items-center gap-1.5">
            <IconButton label={`Kurangi ${step}`} onClick={() => set(g.current - step)} disabled={g.current <= 0} className="border border-line">
              <Minus className="size-4" aria-hidden />
            </IconButton>
            <p className="num min-w-24 text-center">
              <span className="font-display text-xl">{g.current}</span>
              <span className="text-sm text-muted">
                {" "}
                / {g.target} {g.unit}
              </span>
            </p>
            <IconButton label={`Tambah ${step}`} onClick={() => set(g.current + step)} disabled={done} className="border border-line">
              <Plus className="size-4" aria-hidden />
            </IconButton>
          </div>
          {g.deadline && left !== null && (
            <span className={cn("inline-flex items-center gap-1.5 text-xs", !done && left < 0 ? "font-medium text-danger" : "text-muted")}>
              <CalendarClock className="size-3.5" aria-hidden />
              {done
                ? `Tenggat ${fmtShort(g.deadline)}`
                : left < 0
                  ? `Lewat ${-left} hari`
                  : left === 0
                    ? "Tenggat hari ini"
                    : `${left} hari lagi · ${fmtShort(g.deadline)}`}
            </span>
          )}
        </div>
      </article>
    );
  };

  return (
    <>
      <PageHeader
        eyebrow={goals.loading || goals.error ? "Simpan" : `${active.length} aktif · ${reached.length} tercapai`}
        title="Tujuan"
      >
        <Button variant="primary" onClick={() => setModal("new")}>
          <Plus className="size-4" aria-hidden />
          Tujuan baru
        </Button>
      </PageHeader>

      {goals.error ? (
        <ErrorState message={goals.error} onRetry={() => void goals.reload()} />
      ) : goals.loading ? (
        <SkeletonBlock rows={4} />
      ) : goals.data.length === 0 ? (
        <div className="card anim-rise">
          <EmptyState
            icon={<Target aria-hidden />}
            title="Belum ada tujuan"
            hint="Tujuan yang baik punya angka dan tenggat. Tulis satu yang ingin kamu capai dalam beberapa bulan ke depan."
            action={
              <Button variant="primary" onClick={() => setModal("new")}>
                <Plus className="size-4" aria-hidden />
                Tetapkan tujuan pertama
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-8">
          {active.length > 0 && <div className="stagger grid gap-4 md:grid-cols-2">{active.map(card)}</div>}
          {reached.length > 0 && (
            <section>
              <h2 className="eyebrow mb-3">Tercapai</h2>
              <div className="grid gap-4 md:grid-cols-2">{reached.map(card)}</div>
            </section>
          )}
        </div>
      )}

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal === "new" || modal === null ? "Tujuan baru" : "Ubah tujuan"}>
        <GoalForm goal={modal === "new" ? null : modal} onClose={() => setModal(null)} />
      </Modal>
    </>
  );
}
