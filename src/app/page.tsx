"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { ArrowRight, CalendarDays, Flame, ListTodo, MapPin, Pin, Plus, Repeat, Sparkles, Target, Timer } from "lucide-react";
import { EventEditor, sortEvents } from "@/components/events";
import { TaskEditor, TaskRow, completePatch, sortTasks } from "@/components/tasks";
import { Bar, Button, Check, EmptyState, ErrorState, PageHeader, Ring, Section, SkeletonBlock, cn } from "@/components/ui";
import { DAY_SHORT, fmtDuration, fmtLong, fmtTime, toMinutes, useToday, weekDates, weekdayOf, ymd } from "@/lib/dates";
import { MOODS, currentStreak, doneSet, indexLogs, isScheduled } from "@/lib/logic";
import { createRow, setPrefs, systemAction, toast, useCollection, usePrefs } from "@/lib/store";
import { colorVar, tint } from "@/lib/types";
import type { CalendarEvent, FocusSession, Goal, Habit, HabitLog, JournalEntry, Note, Project, Task } from "@/lib/types";

function StatCard({ label, value, sub, icon, children }: { label: string; value: ReactNode; sub: string; icon: ReactNode; children?: ReactNode }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs text-muted [&>svg]:size-3.5 [&>svg]:shrink-0">
          {icon}
          {label}
        </p>
        <p className="num mt-1.5 font-display text-[1.9rem] leading-none">{value}</p>
        <p className="mt-1.5 truncate text-xs text-muted">{sub}</p>
      </div>
      {children && <div className="hidden min-[440px]:block">{children}</div>}
    </div>
  );
}

const MoreLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="inline-flex h-9 items-center gap-1 rounded-full px-2 text-[13px] text-muted transition hover:text-ink">
    {children}
    <ArrowRight className="size-3.5" aria-hidden />
  </Link>
);

export default function TodayPage() {
  const today = useToday();
  const prefs = usePrefs();
  const tasks = useCollection<Task>("tasks");
  const projects = useCollection<Project>("projects");
  const events = useCollection<CalendarEvent>("events");
  const habits = useCollection<Habit>("habits");
  const logs = useCollection<HabitLog>("habit-logs");
  const goals = useCollection<Goal>("goals");
  const sessions = useCollection<FocusSession>("focus-sessions");
  const notes = useCollection<Note>("notes");
  const journal = useCollection<JournalEntry>("journal");

  const [taskModal, setTaskModal] = useState<Task | "new" | null>(null);
  const [eventModal, setEventModal] = useState<CalendarEvent | "new" | null>(null);
  const [quick, setQuick] = useState("");
  const [seeding, setSeeding] = useState(false);

  const collections = [tasks, projects, events, habits, logs, goals, sessions, notes, journal];
  const loading = collections.some((c) => c.loading);
  const error = collections.find((c) => c.error)?.error ?? null;

  const logIndex = useMemo(() => indexLogs(logs.data), [logs.data]);
  const projectById = useMemo(() => new Map(projects.data.map((p) => [p.id, p])), [projects.data]);

  const open = tasks.data.filter((t) => t.status !== "done");
  const overdue = open.filter((t) => t.dueDate !== null && t.dueDate < today).sort(sortTasks);
  const dueToday = open.filter((t) => t.dueDate === today).sort(sortTasks);
  const doneToday = tasks.data.filter((t) => t.status === "done" && t.completedAt && ymd(new Date(t.completedAt)) === today);
  const totalToday = overdue.length + dueToday.length + doneToday.length;

  const eventsToday = events.data.filter((e) => e.date === today).sort(sortEvents);
  const activeHabits = habits.data.filter((h) => !h.archived);
  const habitsToday = activeHabits.filter((h) => isScheduled(h, today));
  const habitsDone = habitsToday.filter((h) => doneSet(logIndex, h.id).has(today)).length;
  const streaks = activeHabits.map((h) => ({ habit: h, streak: currentStreak(h, doneSet(logIndex, h.id), today) }));
  const top = streaks.reduce<(typeof streaks)[number] | null>((best, s) => (!best || s.streak > best.streak ? s : best), null);

  const focusToday = sessions.data.filter((s) => s.date === today);
  const focusMinutes = focusToday.reduce((sum, s) => sum + s.minutes, 0);

  const week = weekDates(today);
  const weekFocus = week.map((d) => sessions.data.filter((s) => s.date === d).reduce((sum, s) => sum + s.minutes, 0));
  const weekDone = week.map(
    (d) => tasks.data.filter((t) => t.status === "done" && t.completedAt && ymd(new Date(t.completedAt)) === d).length,
  );
  const weekMax = Math.max(60, ...weekFocus);

  const activeGoals = goals.data
    .filter((g) => g.current < g.target)
    .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"))
    .slice(0, 3);
  const pinned = notes.data.filter((n) => n.pinned).slice(0, 3);
  const todayEntry = journal.data.find((j) => j.date === today);

  const isEmpty =
    tasks.data.length + events.data.length + habits.data.length + notes.data.length + goals.data.length === 0;

  const now = new Date();
  const hour = now.getHours();
  const nowMin = hour * 60 + now.getMinutes();
  const greeting = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";
  const name = prefs.name.trim();

  const parts = [
    overdue.length + dueToday.length > 0 && `${overdue.length + dueToday.length} tugas`,
    eventsToday.length > 0 && `${eventsToday.length} acara`,
    habitsToday.length - habitsDone > 0 && `${habitsToday.length - habitsDone} kebiasaan`,
  ].filter(Boolean) as string[];
  const summary =
    parts.length === 0
      ? totalToday > 0 || habitsToday.length > 0
        ? "Semua yang direncanakan hari ini sudah beres. Nikmati sisa harimu."
        : "Hari ini masih lapang. Tentukan satu hal terpenting, lalu mulai dari sana."
      : `Menunggu hari ini: ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} dan ${parts[parts.length - 1]}` : parts[0]}.`;

  const toggleHabit = (habit: Habit) => {
    const existing = logs.data.find((l) => l.habitId === habit.id && l.date === today);
    if (existing) {
      if (existing.id > 0) void logs.remove(existing.id);
    } else {
      void logs.createOptimistic({ habitId: habit.id, date: today });
    }
  };

  const addQuick = async (e: FormEvent) => {
    e.preventDefault();
    const title = quick.trim();
    if (!title) return;
    setQuick("");
    await tasks.create({ title, dueDate: today });
  };

  const seed = async () => {
    setSeeding(true);
    try {
      await systemAction("seed", { today });
      setPrefs({ welcomeDismissed: true });
      toast.success("Contoh data dimuat. Hapus kapan saja lewat Pengaturan.");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSeeding(false);
    }
  };

  const taskRow = (t: Task) => (
    <TaskRow
      key={t.id}
      task={t}
      today={today}
      hideDate
      project={t.projectId ? projectById.get(t.projectId) : undefined}
      onToggle={(done) => void tasks.update(t.id, completePatch(done))}
      onOpen={() => setTaskModal(t)}
    />
  );

  return (
    <>
      <PageHeader
        eyebrow={fmtLong(today)}
        title={
          <>
            {greeting}
            {name ? (
              <>
                , <em className="text-accent">{name}</em>
              </>
            ) : null}
            .
          </>
        }
      >
        <Button onClick={() => setEventModal("new")}>
          <CalendarDays className="size-4" aria-hidden />
          Acara
        </Button>
        <Button variant="primary" onClick={() => setTaskModal("new")}>
          <Plus className="size-4" aria-hidden />
          Tugas
        </Button>
      </PageHeader>

      {error ? (
        <ErrorState message={error} onRetry={() => collections.forEach((c) => void c.reload())} />
      ) : loading ? (
        <SkeletonBlock rows={5} />
      ) : (
        <div className="space-y-5">
          <p className="anim-rise -mt-3 max-w-2xl text-[1.05rem] text-pretty text-muted sm:-mt-5">{summary}</p>

          {isEmpty && !prefs.welcomeDismissed && (
            <section className="card anim-rise relative overflow-hidden p-5 sm:p-7">
              <div
                className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full opacity-25 blur-3xl"
                style={{ background: "var(--accent)" }}
                aria-hidden
              />
              <p className="eyebrow">Mulai di sini</p>
              <h2 className="mt-2 max-w-xl font-display text-2xl leading-tight text-balance sm:text-[1.9rem]">
                Satu tempat untuk tugas, jadwal, kebiasaan, dan pikiranmu.
              </h2>
              <p className="mt-2 max-w-xl text-sm text-pretty text-muted">
                Ruang kerjamu masih kosong. Isi namamu, lalu mulai dari nol atau muat contoh data untuk melihat semua fitur
                bekerja. Contoh data bisa dihapus sekaligus dari Pengaturan.
              </p>
              <div className="mt-5 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end">
                <label className="block flex-1">
                  <span className="label">Nama panggilan</span>
                  <input
                    className="input"
                    value={prefs.name}
                    maxLength={40}
                    onChange={(e) => setPrefs({ name: e.target.value })}
                    placeholder="Untuk sapaan di halaman ini"
                    autoComplete="given-name"
                  />
                </label>
                <Button variant="accent" onClick={seed} disabled={seeding}>
                  <Sparkles className="size-4" aria-hidden />
                  {seeding ? "Memuat…" : "Muat contoh data"}
                </Button>
                <Button onClick={() => setPrefs({ welcomeDismissed: true })}>Mulai dari kosong</Button>
              </div>
            </section>
          )}

          <div className="stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard
              label="Tugas hari ini"
              icon={<ListTodo aria-hidden />}
              value={
                <>
                  {doneToday.length}
                  <span className="text-xl text-faint">/{totalToday}</span>
                </>
              }
              sub={overdue.length > 0 ? `${overdue.length} terlambat` : totalToday === 0 ? "Belum ada rencana" : "selesai"}
            >
              <Ring value={totalToday === 0 ? 0 : doneToday.length / totalToday} size={52} stroke={5} color="var(--good)" />
            </StatCard>
            <StatCard
              label="Fokus"
              icon={<Timer aria-hidden />}
              value={fmtDuration(focusMinutes)}
              sub={focusToday.length > 0 ? `${focusToday.length} sesi hari ini` : "Belum ada sesi"}
            />
            <StatCard
              label="Kebiasaan"
              icon={<Repeat aria-hidden />}
              value={
                <>
                  {habitsDone}
                  <span className="text-xl text-faint">/{habitsToday.length}</span>
                </>
              }
              sub={habitsToday.length === 0 ? "Tidak ada jadwal" : habitsDone === habitsToday.length ? "Lengkap hari ini" : "tercentang"}
            >
              <Ring value={habitsToday.length === 0 ? 0 : habitsDone / habitsToday.length} size={52} stroke={5} />
            </StatCard>
            <StatCard
              label="Rangkaian terpanjang"
              icon={<Flame aria-hidden />}
              value={
                <>
                  {top?.streak ?? 0}
                  <span className="ml-1 text-base text-muted">hari</span>
                </>
              }
              sub={top && top.streak > 0 ? `${top.habit.emoji} ${top.habit.name}` : "Mulai dari satu centang"}
            />
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <div className="space-y-5">
              <Section title="Rencana hari ini" action={<MoreLink href="/kalender">Kalender</MoreLink>}>
                {eventsToday.length > 0 && (
                  <ul className="mb-3 space-y-1.5">
                    {eventsToday.map((ev) => {
                      const start = ev.startTime ? toMinutes(ev.startTime) : null;
                      const end = ev.endTime ? toMinutes(ev.endTime) : start !== null ? start + 60 : null;
                      const live = start !== null && end !== null && nowMin >= start && nowMin < end;
                      const past = end !== null && nowMin >= end;
                      return (
                        <li key={ev.id}>
                          <button
                            type="button"
                            onClick={() => setEventModal(ev)}
                            className={cn(
                              "flex w-full items-stretch gap-3 rounded-2xl p-2.5 text-left transition hover:brightness-[0.97]",
                              past && "opacity-60",
                            )}
                            style={{ background: tint(ev.color, 14) }}
                          >
                            <span className="w-1 shrink-0 rounded-full" style={{ background: colorVar(ev.color) }} />
                            <span className="num w-[5.2rem] shrink-0 py-0.5 font-mono text-[12px] leading-5 text-muted">
                              {ev.startTime ? (
                                <>
                                  <span className="text-ink">{fmtTime(ev.startTime)}</span>
                                  {ev.endTime && `–${fmtTime(ev.endTime)}`}
                                </>
                              ) : (
                                "Seharian"
                              )}
                            </span>
                            <span className="min-w-0 flex-1 py-0.5">
                              <span className="block text-[0.95rem] leading-5 font-medium break-words">{ev.title}</span>
                              {ev.location && (
                                <span className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                                  <MapPin className="size-3" aria-hidden />
                                  {ev.location}
                                </span>
                              )}
                            </span>
                            {live && (
                              <span className="self-center rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-ink">
                                Berlangsung
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {overdue.length > 0 && (
                  <>
                    <p className="eyebrow px-2.5 pt-1 text-danger">Terlambat</p>
                    <ul>{overdue.map(taskRow)}</ul>
                  </>
                )}
                {dueToday.length > 0 && (
                  <>
                    {overdue.length > 0 && <p className="eyebrow px-2.5 pt-3">Hari ini</p>}
                    <ul>{dueToday.map(taskRow)}</ul>
                  </>
                )}
                {eventsToday.length === 0 && overdue.length + dueToday.length === 0 && (
                  <EmptyState
                    compact
                    icon={<ListTodo aria-hidden />}
                    title={doneToday.length > 0 ? "Semua tugas hari ini selesai" : "Belum ada rencana untuk hari ini"}
                    hint="Tulis satu tugas di bawah dan tekan Enter."
                  />
                )}
                {doneToday.length > 0 && (
                  <details className="mt-1">
                    <summary className="flex min-h-10 list-none items-center gap-2 rounded-xl px-2.5 text-sm text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                      <ArrowRight className="size-3.5 transition [details[open]_&]:rotate-90" aria-hidden />
                      Selesai hari ini ({doneToday.length})
                    </summary>
                    <ul>{doneToday.map(taskRow)}</ul>
                  </details>
                )}

                <form onSubmit={addQuick} className="mt-3 flex gap-2 border-t border-line pt-3">
                  <input
                    className="input"
                    value={quick}
                    maxLength={200}
                    onChange={(e) => setQuick(e.target.value)}
                    placeholder="Tambah tugas untuk hari ini…"
                    aria-label="Tugas baru untuk hari ini"
                  />
                  <Button type="submit" variant="primary" disabled={!quick.trim()} aria-label="Tambah tugas" className="px-4">
                    <Plus className="size-4" aria-hidden />
                  </Button>
                </form>
              </Section>

              <Section
                title="Minggu ini"
                action={
                  <span className="text-[13px] text-muted">
                    {fmtDuration(weekFocus.reduce((a, b) => a + b, 0))} fokus · {weekDone.reduce((a, b) => a + b, 0)} tugas selesai
                  </span>
                }
              >
                <div className="grid grid-cols-7 gap-1.5 sm:gap-3" role="img" aria-label="Menit fokus dan tugas selesai per hari minggu ini">
                  {week.map((d, i) => {
                    const isToday = d === today;
                    return (
                      <div key={d} className="flex flex-col items-center gap-1.5">
                        <span className="num h-4 text-[11px] text-muted">{weekFocus[i] > 0 ? weekFocus[i] : ""}</span>
                        <div className="flex h-24 w-full items-end justify-center rounded-xl bg-sunken/60 p-1">
                          <div
                            className="w-full rounded-lg transition-[height] duration-700"
                            style={{
                              height: `${Math.max(weekFocus[i] > 0 ? 8 : 0, (weekFocus[i] / weekMax) * 100)}%`,
                              background: isToday ? "var(--accent)" : "var(--ink)",
                              opacity: isToday ? 1 : 0.75,
                            }}
                          />
                        </div>
                        <span className={cn("text-xs", isToday ? "font-semibold text-accent" : "text-muted")}>
                          {DAY_SHORT[weekdayOf(d)]}
                        </span>
                        <span className="num text-[11px] text-muted">{weekDone[i] > 0 ? `✓ ${weekDone[i]}` : "·"}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-muted">Batang: menit fokus. Angka bercentang: tugas yang diselesaikan.</p>
              </Section>
            </div>

            <div className="space-y-5">
              <Section title="Kebiasaan" action={<MoreLink href="/kebiasaan">Semua</MoreLink>}>
                {habitsToday.length === 0 ? (
                  <EmptyState
                    compact
                    icon={<Repeat aria-hidden />}
                    title={activeHabits.length === 0 ? "Belum ada kebiasaan" : "Tidak ada jadwal hari ini"}
                    hint={activeHabits.length === 0 ? "Mulai dari satu kebiasaan kecil yang mudah dilakukan." : undefined}
                    action={
                      activeHabits.length === 0 ? (
                        <Link href="/kebiasaan" className="text-sm font-medium text-accent underline-offset-4 hover:underline">
                          Buat kebiasaan
                        </Link>
                      ) : undefined
                    }
                  />
                ) : (
                  <ul className="space-y-1">
                    {habitsToday.map((h) => {
                      const done = doneSet(logIndex, h.id).has(today);
                      const streak = streaks.find((s) => s.habit.id === h.id)?.streak ?? 0;
                      return (
                        <li key={h.id}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={done}
                            onClick={() => toggleHabit(h)}
                            className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-2.5 py-1.5 text-left transition hover:bg-sunken/60"
                          >
                            <span
                              className="grid size-9 shrink-0 place-items-center rounded-xl text-lg"
                              style={{ background: tint(h.color, 18) }}
                              aria-hidden
                            >
                              {h.emoji}
                            </span>
                            <span className={cn("min-w-0 flex-1 text-[0.95rem]", done && "text-muted")}>{h.name}</span>
                            {streak > 1 && (
                              <span className="num inline-flex items-center gap-0.5 text-xs text-muted">
                                <Flame className="size-3.5" style={{ color: "var(--c-ember)" }} aria-hidden />
                                {streak}
                              </span>
                            )}
                            <span
                              className="grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] transition"
                              style={{
                                borderColor: done ? colorVar(h.color) : "var(--faint)",
                                background: done ? colorVar(h.color) : "transparent",
                              }}
                              aria-hidden
                            >
                              {done && (
                                <svg viewBox="0 0 12 12" className="anim-tick size-3.5" fill="none" stroke="var(--surface)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M2.5 6.5l2.4 2.4 4.6-5.2" />
                                </svg>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Section>

              <Section title="Bagaimana harimu?" action={<MoreLink href="/jurnal">Jurnal</MoreLink>}>
                <div role="radiogroup" aria-label="Suasana hati hari ini" className="grid grid-cols-5 gap-1.5">
                  {MOODS.map((m) => {
                    const selected = todayEntry?.mood === m.value;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => void createRow<JournalEntry>("journal", { date: today, mood: selected ? null : m.value })}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-2xl border py-2.5 transition hover:-translate-y-0.5",
                          selected ? "border-accent bg-accent/10" : "border-transparent hover:bg-sunken/60",
                        )}
                      >
                        <span className={cn("text-2xl transition", !selected && !!todayEntry?.mood && "opacity-50 grayscale")} aria-hidden>
                          {m.emoji}
                        </span>
                        <span className="text-[11px] text-muted">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </Section>

              {activeGoals.length > 0 && (
                <Section title="Tujuan" action={<MoreLink href="/tujuan">Semua</MoreLink>}>
                  <ul className="space-y-4">
                    {activeGoals.map((g) => (
                      <li key={g.id}>
                        <div className="mb-1.5 flex items-baseline justify-between gap-3">
                          <span className="min-w-0 truncate text-[0.95rem]">{g.title}</span>
                          <span className="num shrink-0 text-xs text-muted">
                            {g.current}/{g.target} {g.unit}
                          </span>
                        </div>
                        <Bar value={g.current / g.target} />
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {pinned.length > 0 && (
                <Section title="Catatan tersemat" action={<MoreLink href="/catatan">Semua</MoreLink>}>
                  <ul className="space-y-2">
                    {pinned.map((n) => (
                      <li key={n.id}>
                        <Link
                          href={`/catatan?id=${n.id}`}
                          className="block rounded-2xl p-3 transition hover:brightness-[0.97]"
                          style={{ background: tint(n.color, 16) }}
                        >
                          <span className="flex items-center gap-1.5 text-sm font-medium">
                            <Pin className="size-3.5 shrink-0" style={{ color: colorVar(n.color) }} aria-hidden />
                            <span className="truncate">{n.title || "Tanpa judul"}</span>
                          </span>
                          {n.content && <span className="mt-1 line-clamp-2 text-[13px] whitespace-pre-line text-muted">{n.content}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {activeGoals.length === 0 && pinned.length === 0 && (
                <Section title="Tujuan">
                  <EmptyState
                    compact
                    icon={<Target aria-hidden />}
                    title="Belum ada tujuan aktif"
                    action={
                      <Link href="/tujuan" className="text-sm font-medium text-accent underline-offset-4 hover:underline">
                        Tetapkan tujuan
                      </Link>
                    }
                  />
                </Section>
              )}
            </div>
          </div>
        </div>
      )}

      <TaskEditor
        open={taskModal !== null}
        onClose={() => setTaskModal(null)}
        task={taskModal === "new" ? null : taskModal}
        defaults={{ dueDate: today }}
      />
      <EventEditor
        open={eventModal !== null}
        onClose={() => setEventModal(null)}
        event={eventModal === "new" ? null : eventModal}
        defaults={{ date: today, startTime: "09:00", endTime: "10:00" }}
      />
    </>
  );
}
