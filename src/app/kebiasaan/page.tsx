"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Archive, ArchiveRestore, Check as CheckIcon, ChevronLeft, ChevronRight, Flame, Pencil, Plus, Repeat, Trophy } from "lucide-react";
import { Button, ColorPicker, DeleteButton, EmptyState, ErrorState, Field, IconButton, Modal, PageHeader, Ring, Section, SkeletonBlock, cn } from "@/components/ui";
import { DAY_LONG, DAY_SHORT, WEEK_ORDER, addDays, fmtMonthOnly, fmtShort, useToday, weekDates, weekStart, weekdayOf } from "@/lib/dates";
import { bestStreak, completionRate, currentStreak, doneSet, indexLogs, isScheduled } from "@/lib/logic";
import { useCollection } from "@/lib/store";
import { colorVar, tint } from "@/lib/types";
import type { Habit, HabitLog } from "@/lib/types";

const EMOJI = ["✦", "💧", "📖", "🏃", "🧘", "🌙", "🥗", "✍️", "🎸", "🧹", "💊", "☀️", "💻", "🙏", "🚶", "🦷"];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const HEAT_WEEKS = 18;

function scheduleText(days: number[]) {
  if (days.length === 7) return "Setiap hari";
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return "Hari kerja";
  if (days.length === 2 && days.includes(0) && days.includes(6)) return "Akhir pekan";
  return WEEK_ORDER.filter((d) => days.includes(d))
    .map((d) => DAY_SHORT[d])
    .join(", ");
}

function HabitForm({ habit, onClose }: { habit: Habit | null; onClose: () => void }) {
  const habits = useCollection<Habit>("habits");
  const [name, setName] = useState(habit?.name ?? "");
  const [emoji, setEmoji] = useState(habit?.emoji ?? "✦");
  const [color, setColor] = useState(habit?.color ?? "moss");
  const [days, setDays] = useState<number[]>(habit?.days ?? EVERY_DAY);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return setError("Nama kebiasaan belum diisi.");
    if (days.length === 0) return setError("Pilih minimal satu hari.");
    setError("");
    setSaving(true);
    const payload = { name: clean, emoji: emoji.trim() || "✦", color, days: [...days].sort((a, b) => a - b) };
    const ok = habit ? await habits.update(habit.id, payload) : (await habits.create(payload)) !== null;
    setSaving(false);
    if (ok) onClose();
  };

  const preset = (label: string, value: number[]) => {
    const active = value.length === days.length && value.every((d) => days.includes(d));
    return (
      <button
        key={label}
        type="button"
        onClick={() => setDays(value)}
        className={cn(
          "h-8 rounded-full border px-3 text-xs transition",
          active ? "border-ink bg-ink text-bg" : "border-line text-muted hover:border-faint hover:text-ink",
        )}
      >
        {label}
      </button>
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Nama kebiasaan" hint="Buat sekecil mungkin supaya mudah dimulai, mis. “Baca 5 halaman”.">
        <input autoFocus={!habit} className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Kebiasaan yang ingin dibangun" />
      </Field>

      <div>
        <span className="label">Ikon</span>
        <div className="flex flex-wrap gap-1">
          {EMOJI.map((em) => (
            <button
              key={em}
              type="button"
              aria-label={`Ikon ${em}`}
              aria-pressed={emoji === em}
              onClick={() => setEmoji(em)}
              className={cn(
                "grid size-10 place-items-center rounded-xl text-lg transition hover:bg-sunken",
                emoji === em && "bg-sunken ring-2 ring-ink",
              )}
            >
              {em}
            </button>
          ))}
          <input
            className="input !w-20 text-center"
            value={emoji}
            maxLength={8}
            onChange={(e) => setEmoji(e.target.value)}
            aria-label="Ikon lain (emoji)"
          />
        </div>
      </div>

      <div>
        <span className="label">Warna</span>
        <ColorPicker value={color} onChange={setColor} />
      </div>

      <div>
        <span className="label">Jadwal</span>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEK_ORDER.map((d) => {
            const on = days.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                aria-label={DAY_LONG[d]}
                onClick={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])}
                className={cn(
                  "h-11 rounded-xl border text-[13px] font-medium transition",
                  on ? "border-transparent text-accent-ink" : "border-line text-muted hover:border-faint",
                )}
                style={on ? { background: "var(--accent)" } : undefined}
              >
                {DAY_SHORT[d]}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {preset("Setiap hari", EVERY_DAY)}
          {preset("Hari kerja", [1, 2, 3, 4, 5])}
          {preset("Akhir pekan", [0, 6])}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {habit ? (
          <div className="flex flex-wrap items-center">
            <DeleteButton
              onDelete={() => {
                void habits.remove(habit.id);
                onClose();
              }}
            />
            <button
              type="button"
              onClick={() => {
                void habits.update(habit.id, { archived: !habit.archived });
                onClose();
              }}
              className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-muted transition hover:bg-sunken hover:text-ink"
            >
              {habit.archived ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
              {habit.archived ? "Aktifkan lagi" : "Arsipkan"}
            </button>
          </div>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Menyimpan…" : habit ? "Simpan" : "Tambah"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export default function HabitsPage() {
  const today = useToday();
  const habits = useCollection<Habit>("habits");
  const logs = useCollection<HabitLog>("habit-logs");
  const [modal, setModal] = useState<Habit | "new" | null>(null);
  const [weekOf, setWeekOf] = useState(today);
  const [heatRaw, setHeatFor] = useState<number | "all">("all");

  const index = useMemo(() => indexLogs(logs.data), [logs.data]);
  const active = habits.data.filter((h) => !h.archived);
  const heatFor = heatRaw !== "all" && active.some((h) => h.id === heatRaw) ? heatRaw : "all";
  const archived = habits.data.filter((h) => h.archived);
  const days = weekDates(weekOf);
  const isCurrentWeek = weekStart(weekOf) === weekStart(today);

  const stats = active.map((h) => {
    const done = doneSet(index, h.id);
    return { habit: h, done, streak: currentStreak(h, done, today), best: bestStreak(h, done, today), rate: completionRate(h, done, today) };
  });
  const scheduledToday = active.filter((h) => isScheduled(h, today));
  const doneToday = scheduledToday.filter((h) => doneSet(index, h.id).has(today)).length;
  const topStreak = stats.reduce((m, s) => Math.max(m, s.streak), 0);
  const record = stats.reduce((m, s) => Math.max(m, s.best), 0);
  const rates = stats.map((s) => s.rate).filter((r): r is number => r !== null);
  const avgRate = rates.length === 0 ? null : rates.reduce((a, b) => a + b, 0) / rates.length;

  const toggle = (habit: Habit, date: string) => {
    const existing = logs.data.find((l) => l.habitId === habit.id && l.date === date);
    if (existing) {
      if (existing.id > 0) void logs.remove(existing.id);
    } else {
      void logs.createOptimistic({ habitId: habit.id, date });
    }
  };

  // Peta panas: kolom = minggu, baris = Senin..Minggu.
  const heatHabits = heatFor === "all" ? active : active.filter((h) => h.id === heatFor);
  const heatStart = addDays(weekStart(today), -(HEAT_WEEKS - 1) * 7);
  const heatColor = heatFor === "all" ? "var(--accent)" : colorVar(heatHabits[0]?.color ?? "ember");
  const heatWeeks = Array.from({ length: HEAT_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(heatStart, w * 7 + d);
      const scheduled = heatHabits.filter((h) => isScheduled(h, date) || doneSet(index, h.id).has(date));
      const hit = scheduled.filter((h) => doneSet(index, h.id).has(date)).length;
      return { date, scheduled: scheduled.length, hit, future: date > today };
    }),
  );

  const loading = habits.loading || logs.loading;
  const error = habits.error ?? logs.error;

  return (
    <>
      <PageHeader eyebrow="Ritme" title="Kebiasaan">
        <Button variant="primary" onClick={() => setModal("new")}>
          <Plus className="size-4" aria-hidden />
          Kebiasaan baru
        </Button>
      </PageHeader>

      {error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            void habits.reload();
            void logs.reload();
          }}
        />
      ) : loading ? (
        <SkeletonBlock rows={5} />
      ) : habits.data.length === 0 ? (
        <div className="card anim-rise">
          <EmptyState
            icon={<Repeat aria-hidden />}
            title="Belum ada kebiasaan"
            hint="Kebiasaan kecil yang dilakukan tiap hari lebih kuat daripada niat besar. Mulai dari satu saja."
            action={
              <Button variant="primary" onClick={() => setModal("new")}>
                <Plus className="size-4" aria-hidden />
                Buat kebiasaan pertama
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="stagger grid gap-3 sm:grid-cols-3">
            <div className="card flex items-center gap-4 p-4">
              <Ring value={scheduledToday.length === 0 ? 0 : doneToday / scheduledToday.length} size={56} stroke={6}>
                <span className="num text-xs font-semibold">
                  {doneToday}/{scheduledToday.length}
                </span>
              </Ring>
              <div>
                <p className="text-xs text-muted">Hari ini</p>
                <p className="font-display text-xl leading-tight">
                  {scheduledToday.length === 0 ? "Tidak ada jadwal" : doneToday === scheduledToday.length ? "Lengkap" : `${scheduledToday.length - doneToday} lagi`}
                </p>
              </div>
            </div>
            <div className="card flex items-center gap-4 p-4">
              <div className="grid size-14 place-items-center rounded-full" style={{ background: tint("ember", 18) }}>
                <Flame className="size-6" style={{ color: "var(--c-ember)" }} aria-hidden />
              </div>
              <div>
                <p className="text-xs text-muted">Rangkaian aktif terpanjang</p>
                <p className="num font-display text-xl leading-tight">{topStreak} hari</p>
              </div>
            </div>
            <div className="card flex items-center gap-4 p-4">
              <div className="grid size-14 place-items-center rounded-full" style={{ background: tint("amber", 20) }}>
                <Trophy className="size-6" style={{ color: "var(--c-amber)" }} aria-hidden />
              </div>
              <div>
                <p className="text-xs text-muted">Rekor · rata-rata 30 hari</p>
                <p className="num font-display text-xl leading-tight">
                  {record} hari · {avgRate === null ? "–" : `${Math.round(avgRate * 100)}%`}
                </p>
              </div>
            </div>
          </div>

          <Section
            className="anim-rise"
            title={isCurrentWeek ? "Minggu ini" : `${fmtShort(days[0])} – ${fmtShort(days[6])}`}
            action={
              <div className="flex items-center gap-1">
                <IconButton label="Minggu sebelumnya" onClick={() => setWeekOf(addDays(weekOf, -7))}>
                  <ChevronLeft className="size-5" aria-hidden />
                </IconButton>
                {!isCurrentWeek && (
                  <Button size="sm" onClick={() => setWeekOf(today)}>
                    Minggu ini
                  </Button>
                )}
                <IconButton label="Minggu berikutnya" disabled={isCurrentWeek} onClick={() => setWeekOf(addDays(weekOf, 7))}>
                  <ChevronRight className="size-5" aria-hidden />
                </IconButton>
              </div>
            }
          >
            {active.length === 0 ? (
              <EmptyState compact icon={<Archive aria-hidden />} title="Semua kebiasaan sedang diarsipkan" hint="Aktifkan lagi dari daftar arsip di bawah." />
            ) : (
              <ul className="divide-y divide-line">
                {stats.map(({ habit: h, done, streak, rate }) => (
                  <li key={h.id} className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-1 md:flex-row md:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="grid size-11 shrink-0 place-items-center rounded-2xl text-xl" style={{ background: tint(h.color, 18) }} aria-hidden>
                        {h.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.98rem] font-medium">{h.name}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted">
                          <span>{scheduleText(h.days)}</span>
                          <span className="num inline-flex items-center gap-0.5">
                            <Flame className="size-3.5" style={{ color: streak > 0 ? "var(--c-ember)" : undefined }} aria-hidden />
                            {streak} hari
                          </span>
                          {rate !== null && <span className="num">{Math.round(rate * 100)}% / 30 hari</span>}
                        </p>
                      </div>
                      <IconButton label={`Ubah ${h.name}`} onClick={() => setModal(h)} className="md:order-last">
                        <Pencil className="size-4" aria-hidden />
                      </IconButton>
                    </div>
                    <div className="grid grid-cols-7 gap-1 md:w-[21rem] md:shrink-0">
                      {days.map((d) => {
                        const isDone = done.has(d);
                        const scheduled = isScheduled(h, d);
                        const future = d > today;
                        const disabled = future || (!scheduled && !isDone);
                        return (
                          <div key={d} className="flex flex-col items-center gap-1">
                            <span className={cn("text-[10px]", d === today ? "font-semibold text-accent" : "text-muted")}>
                              {DAY_SHORT[weekdayOf(d)]} {Number(d.slice(8))}
                            </span>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={isDone}
                              aria-label={`${h.name}, ${DAY_LONG[weekdayOf(d)]} ${fmtShort(d)}${!scheduled ? " (tidak dijadwalkan)" : ""}`}
                              disabled={disabled}
                              onClick={() => toggle(h, d)}
                              className={cn(
                                "grid size-10 place-items-center rounded-full border-[1.5px] transition enabled:hover:scale-110 enabled:active:scale-95",
                                !scheduled && !isDone && "border-dashed opacity-40",
                                future && scheduled && "opacity-45",
                                d === today && !isDone && "border-2",
                              )}
                              style={{
                                borderColor: isDone ? colorVar(h.color) : d === today && scheduled ? colorVar(h.color) : "var(--line)",
                                background: isDone ? colorVar(h.color) : "transparent",
                                color: "var(--surface)",
                              }}
                            >
                              {isDone && <CheckIcon className="anim-tick size-5" strokeWidth={3} aria-hidden />}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {active.length > 0 && (
            <Section
              className="anim-rise"
              title={`${HEAT_WEEKS} minggu terakhir`}
              action={
                <select
                  className="input !min-h-9 !w-auto !py-1 !text-[13px]"
                  value={String(heatFor)}
                  onChange={(e) => setHeatFor(e.target.value === "all" ? "all" : Number(e.target.value))}
                  aria-label="Pilih kebiasaan untuk peta panas"
                >
                  <option value="all">Semua kebiasaan</option>
                  {active.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.emoji} {h.name}
                    </option>
                  ))}
                </select>
              }
            >
              <div className="pb-1">
                <div className="max-w-[46rem]">
                  <div className="mb-1 grid gap-[3px] pl-[2.2rem] text-[10px] text-muted sm:gap-1 sm:pl-9" style={{ gridTemplateColumns: `repeat(${HEAT_WEEKS}, minmax(0, 1fr))` }}>
                    {heatWeeks.map((w, i) => {
                      const first = w[0].date;
                      const show = i === 0 || first.slice(5, 7) !== heatWeeks[i - 1][0].date.slice(5, 7);
                      return (
                        <span key={first} className="whitespace-nowrap capitalize">
                          {show ? fmtMonthOnly(first).slice(0, 3) : ""}
                        </span>
                      );
                    })}
                  </div>
                  <div className="flex gap-[3px] sm:gap-1">
                    <div className="grid w-8 shrink-0 grid-rows-7 gap-[3px] text-[10px] text-muted sm:gap-1">
                      {WEEK_ORDER.map((d, i) => (
                        <span key={d} className="flex items-center">
                          {i % 2 === 0 ? DAY_SHORT[d] : ""}
                        </span>
                      ))}
                    </div>
                    <div className="grid flex-1 gap-[3px] sm:gap-1" style={{ gridTemplateColumns: `repeat(${HEAT_WEEKS}, minmax(0, 1fr))` }}>
                      {heatWeeks.map((w) => (
                        <div key={w[0].date} className="grid grid-rows-7 gap-[3px] sm:gap-1">
                          {w.map((cell) => {
                            const ratio = cell.scheduled === 0 ? 0 : cell.hit / cell.scheduled;
                            return (
                              <div
                                key={cell.date}
                                title={cell.future ? fmtShort(cell.date) : `${fmtShort(cell.date)}: ${cell.hit} dari ${cell.scheduled}`}
                                className={cn("aspect-square rounded-[3px] sm:rounded-[5px]", cell.date === today && "ring-[1.5px] ring-ink ring-offset-1 ring-offset-[var(--surface)]")}
                                style={
                                  cell.future
                                    ? { border: "1px dashed var(--line)" }
                                    : ratio === 0
                                      ? { background: "var(--sunken)" }
                                      : { background: heatColor, opacity: 0.25 + ratio * 0.75 }
                                }
                              />
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-muted">
                    Sedikit
                    {[0, 0.33, 0.66, 1].map((r) => (
                      <span
                        key={r}
                        className="size-3 rounded-[4px]"
                        style={r === 0 ? { background: "var(--sunken)" } : { background: heatColor, opacity: 0.25 + r * 0.75 }}
                      />
                    ))}
                    Lengkap
                  </div>
                </div>
              </div>
            </Section>
          )}

          {archived.length > 0 && (
            <details className="card p-2">
              <summary className="flex min-h-11 list-none items-center gap-2 rounded-xl px-3 text-sm text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                <Archive className="size-4" aria-hidden />
                Diarsipkan ({archived.length})
              </summary>
              <ul className="px-1 pb-1">
                {archived.map((h) => (
                  <li key={h.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5">
                    <span className="text-lg" aria-hidden>
                      {h.emoji}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-muted">{h.name}</span>
                    <Button size="sm" onClick={() => void habits.update(h.id, { archived: false })}>
                      Aktifkan
                    </Button>
                    <IconButton label={`Ubah ${h.name}`} onClick={() => setModal(h)}>
                      <Pencil className="size-4" aria-hidden />
                    </IconButton>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal === "new" || modal === null ? "Kebiasaan baru" : "Ubah kebiasaan"}>
        <HabitForm habit={modal === "new" ? null : modal} onClose={() => setModal(null)} />
      </Modal>
    </>
  );
}
