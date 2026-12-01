"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { Check as CheckIcon, Pause, Play, RotateCcw, Settings2, SkipForward, Timer, Trash2 } from "lucide-react";
import { MODE_LABEL, fmtClock, useFocus } from "@/components/focus";
import type { Mode } from "@/components/focus";
import { Button, EmptyState, ErrorState, IconButton, PageHeader, Section, SkeletonBlock, cn } from "@/components/ui";
import { DAY_SHORT, addDays, fmtDuration, useToday, weekdayOf } from "@/lib/dates";
import { useCollection, usePrefs } from "@/lib/store";
import type { FocusSession, Task } from "@/lib/types";

const MODES: Mode[] = ["focus", "short", "long"];

export default function FocusPage() {
  const today = useToday();
  const focus = useFocus();
  const prefs = usePrefs();
  const sessions = useCollection<FocusSession>("focus-sessions");
  const tasks = useCollection<Task>("tasks");
  const [manualMin, setManualMin] = useState("25");
  const [manualLabel, setManualLabel] = useState("");
  const [manualError, setManualError] = useState("");

  const openTasks = tasks.data.filter((t) => t.status !== "done");
  const todaySessions = sessions.data.filter((s) => s.date === today).sort((a, b) => b.id - a.id);
  const todayMin = todaySessions.reduce((sum, s) => sum + s.minutes, 0);
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const perDay = last7.map((d) => sessions.data.filter((s) => s.date === d).reduce((sum, s) => sum + s.minutes, 0));
  const max = Math.max(60, ...perDay);
  const weekTotal = perDay.reduce((a, b) => a + b, 0);
  const allTotal = sessions.data.reduce((sum, s) => sum + s.minutes, 0);

  const progress = focus.totalMs === 0 ? 0 : 1 - focus.remaining / focus.totalMs;
  const R = 46;
  const C = 2 * Math.PI * R;
  const ringColor = focus.mode === "focus" ? "var(--accent)" : "var(--good)";
  const inSet = focus.cycle % 4 === 0 && focus.cycle > 0 && focus.mode === "long" ? 4 : focus.cycle % 4;
  const minutesOf = (m: Mode) => (m === "focus" ? prefs.focusMin : m === "short" ? prefs.shortMin : prefs.longMin);

  const addManual = async (e: FormEvent) => {
    e.preventDefault();
    const minutes = Number(manualMin);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
      return setManualError("Isi durasi 1 sampai 600 menit.");
    }
    setManualError("");
    const row = await sessions.create({ minutes, date: today, label: manualLabel.trim() });
    if (row) setManualLabel("");
  };

  return (
    <>
      <PageHeader eyebrow="Ritme" title="Fokus">
        <Link
          href="/pengaturan"
          className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 text-sm font-medium transition hover:bg-sunken"
        >
          <Settings2 className="size-4" aria-hidden />
          Atur durasi
        </Link>
      </PageHeader>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="card anim-rise flex flex-col items-center px-4 py-6 sm:px-8 sm:py-9" aria-label="Timer">
          <div role="group" aria-label="Mode timer" className="flex max-w-full rounded-full bg-sunken p-1">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={focus.mode === m}
                disabled={focus.running && focus.mode !== m}
                onClick={() => focus.switchMode(m)}
                className={cn(
                  "h-9 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition disabled:opacity-40 sm:px-4",
                  focus.mode === m ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
                )}
              >
                {MODE_LABEL[m]} <span className="num opacity-60">{minutesOf(m)}</span>
              </button>
            ))}
          </div>

          <div className="relative mt-8 aspect-square w-[min(19rem,72vw)]">
            <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
              <circle cx="50" cy="50" r={R} fill="none" stroke="var(--sunken)" strokeWidth="3" />
              <circle
                cx="50"
                cy="50"
                r={R}
                fill="none"
                stroke={ringColor}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={C * progress}
                style={{ transition: "stroke-dashoffset 0.3s linear, stroke 0.3s" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="eyebrow">{MODE_LABEL[focus.mode]}</p>
              <p
                role="timer"
                aria-label={`Sisa waktu ${fmtClock(focus.remaining)}`}
                className="num mt-1 font-mono text-[clamp(3rem,15vw,4.6rem)] leading-none font-medium tracking-tight"
              >
                {fmtClock(focus.remaining)}
              </p>
              <div className="mt-4 flex items-center gap-1.5" aria-label={`${inSet} dari 4 sesi dalam putaran ini`}>
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className="size-2 rounded-full transition"
                    style={{ background: i < inSet ? "var(--accent)" : "var(--line)" }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-3">
            <IconButton label="Ulang dari awal" onClick={focus.reset} disabled={!focus.active} className="size-12 border border-line">
              <RotateCcw className="size-5" aria-hidden />
            </IconButton>
            <button
              type="button"
              onClick={focus.running ? focus.pause : focus.start}
              className="inline-flex h-14 min-w-40 items-center justify-center gap-2.5 rounded-full bg-accent px-8 text-base font-semibold text-accent-ink shadow-[0_10px_30px_-10px_var(--accent)] transition hover:brightness-110 active:scale-[0.98]"
            >
              {focus.running ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
              {focus.running ? "Jeda" : focus.active ? "Lanjutkan" : "Mulai"}
            </button>
            <IconButton
              label={focus.mode === "focus" ? "Catat sesi dan selesai lebih awal" : "Lewati istirahat"}
              onClick={focus.finishEarly}
              disabled={focus.mode === "focus" && !focus.active}
              className="size-12 border border-line"
            >
              {focus.mode === "focus" ? <CheckIcon className="size-5" aria-hidden /> : <SkipForward className="size-5" aria-hidden />}
            </IconButton>
          </div>
          <p className="mt-3 h-4 text-xs text-muted">
            {focus.mode === "focus" && focus.active ? "Tombol centang mencatat menit yang sudah berjalan." : ""}
          </p>

          <label className="mt-5 block w-full max-w-md">
            <span className="label text-center">Sedang mengerjakan apa?</span>
            <input
              className="input text-center"
              list="tugas-terbuka"
              value={focus.label}
              maxLength={200}
              onChange={(e) => {
                const value = e.target.value;
                const match = openTasks.find((t) => t.title === value);
                focus.setTarget(match?.id ?? null, value);
              }}
              placeholder="Pilih tugas atau tulis sendiri"
            />
            <datalist id="tugas-terbuka">
              {openTasks.map((t) => (
                <option key={t.id} value={t.title} />
              ))}
            </datalist>
            {focus.taskId !== null && <span className="mt-1.5 block text-center text-xs text-muted">Terhubung ke tugas di daftar.</span>}
          </label>
        </section>

        <div className="space-y-5">
          {sessions.error ? (
            <ErrorState message={sessions.error} onRetry={() => void sessions.reload()} />
          ) : sessions.loading ? (
            <SkeletonBlock rows={4} />
          ) : (
            <>
              <Section
                className="anim-rise"
                title="Hari ini"
                action={
                  <span className="num text-sm text-muted">
                    {fmtDuration(todayMin)} · {todaySessions.length} sesi
                  </span>
                }
              >
                {todaySessions.length === 0 ? (
                  <EmptyState compact icon={<Timer aria-hidden />} title="Belum ada sesi hari ini" hint="Tekan Mulai, lalu kerjakan satu hal saja sampai bel berbunyi." />
                ) : (
                  <ul>
                    {todaySessions.map((s) => (
                      <li key={s.id} className="flex items-center gap-3 rounded-xl py-1 pr-0 pl-2">
                        <span className="num w-14 shrink-0 font-mono text-sm">{s.minutes} mnt</span>
                        <span className={cn("min-w-0 flex-1 truncate text-sm", !s.label && "text-muted")}>{s.label || "Tanpa label"}</span>
                        <span className="num shrink-0 text-xs text-muted">
                          {new Date(s.createdAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                        <IconButton label={`Hapus sesi ${s.minutes} menit`} onClick={() => void sessions.remove(s.id)}>
                          <Trash2 className="size-4" aria-hidden />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                )}
                <form onSubmit={addManual} className="mt-3 border-t border-line pt-3">
                  <p className="label">Catat sesi tanpa timer</p>
                  <div className="flex gap-2">
                    <input
                      className="input !w-20 shrink-0 text-center"
                      inputMode="numeric"
                      value={manualMin}
                      onChange={(e) => setManualMin(e.target.value.replace(/\D/g, "").slice(0, 3))}
                      aria-label="Durasi dalam menit"
                    />
                    <input
                      className="input min-w-0"
                      value={manualLabel}
                      maxLength={200}
                      onChange={(e) => setManualLabel(e.target.value)}
                      placeholder="Label (opsional)"
                      aria-label="Label sesi"
                    />
                    <Button type="submit">Catat</Button>
                  </div>
                  {manualError && (
                    <p role="alert" className="mt-1.5 text-sm text-danger">
                      {manualError}
                    </p>
                  )}
                </form>
              </Section>

              <Section className="anim-rise" title="7 hari terakhir" action={<span className="num text-sm text-muted">{fmtDuration(weekTotal)}</span>}>
                <div className="grid grid-cols-7 gap-2" role="img" aria-label="Menit fokus per hari selama tujuh hari terakhir">
                  {last7.map((d, i) => (
                    <div key={d} className="flex flex-col items-center gap-1.5">
                      <span className="num h-4 text-[11px] text-muted">{perDay[i] > 0 ? perDay[i] : ""}</span>
                      <div className="flex h-20 w-full items-end rounded-xl bg-sunken/60 p-1">
                        <div
                          className="w-full rounded-lg transition-[height] duration-700"
                          style={{
                            height: `${Math.max(perDay[i] > 0 ? 8 : 0, (perDay[i] / max) * 100)}%`,
                            background: d === today ? "var(--accent)" : "var(--ink)",
                            opacity: d === today ? 1 : 0.75,
                          }}
                        />
                      </div>
                      <span className={cn("text-xs", d === today ? "font-semibold text-accent" : "text-muted")}>{DAY_SHORT[weekdayOf(d)]}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted">
                  Total sepanjang waktu: <span className="num text-ink">{fmtDuration(allTotal)}</span> dari {sessions.data.length} sesi.
                </p>
              </Section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
