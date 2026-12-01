"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Feather } from "lucide-react";
import { Button, DeleteButton, EmptyState, ErrorState, IconButton, PageHeader, Section, SkeletonBlock, cn } from "@/components/ui";
import { DAY_SHORT, addDays, fmtMedium, fmtShort, relativeDay, useToday, weekdayOf } from "@/lib/dates";
import { MOODS, moodOf } from "@/lib/logic";
import { createRow, useCollection } from "@/lib/store";
import type { JournalEntry } from "@/lib/types";

const MOOD_COLOR = ["", "var(--c-rose)", "var(--c-amber)", "var(--c-stone)", "var(--c-teal)", "var(--c-moss)"];

type Draft = { mood: number | null; gratitude: string; content: string };

function Editor({ date, entry, onDelete }: { date: string; entry: JournalEntry | undefined; onDelete: () => void }) {
  const [draft, setDraft] = useState<Draft>({
    mood: entry?.mood ?? null,
    gratitude: entry?.gratitude ?? "",
    content: entry?.content ?? "",
  });
  const [state, setState] = useState<"saved" | "dirty" | "saving">("saved");
  const pending = useRef<Draft | null>(null);
  const timer = useRef<number | null>(null);
  const exists = useRef(entry !== undefined);

  const flush = useCallback(async () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    const empty = next.mood === null && !next.gratitude.trim() && !next.content.trim();
    if (empty && !exists.current) return setState("saved");
    setState("saving");
    const row = await createRow<JournalEntry>("journal", { date, ...next });
    if (row) {
      exists.current = true;
      if (!pending.current) setState("saved");
    } else {
      pending.current = pending.current ?? next;
      setState("dirty");
    }
  }, [date]);

  const change = (patch: Partial<Draft>, immediate = false) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    pending.current = next;
    setState("dirty");
    if (timer.current) window.clearTimeout(timer.current);
    if (immediate) void flush();
    else timer.current = window.setTimeout(() => void flush(), 800);
  };

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
      const next = pending.current;
      pending.current = null;
      if (next && (exists.current || next.mood !== null || next.gratitude.trim() || next.content.trim())) {
        void createRow<JournalEntry>("journal", { date, ...next });
      }
    },
    [date],
  );

  return (
    <section className="card anim-rise p-4 sm:p-6" aria-label={`Jurnal ${fmtMedium(date)}`}>
      <p className="label">Bagaimana perasaanmu?</p>
      <div role="radiogroup" aria-label="Suasana hati" className="grid max-w-md grid-cols-5 gap-1.5">
        {MOODS.map((m) => {
          const selected = draft.mood === m.value;
          return (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => change({ mood: selected ? null : m.value }, true)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl border py-2.5 transition hover:-translate-y-0.5",
                selected ? "border-accent bg-accent/10" : "border-line hover:border-faint",
              )}
            >
              <span className={cn("text-2xl transition", !selected && draft.mood !== null && "opacity-50 grayscale")} aria-hidden>
                {m.emoji}
              </span>
              <span className="text-[11px] text-muted">{m.label}</span>
            </button>
          );
        })}
      </div>

      <label className="mt-6 block">
        <span className="label">Hal yang kamu syukuri hari ini</span>
        <textarea
          className="input min-h-24 resize-y leading-relaxed"
          value={draft.gratitude}
          maxLength={5000}
          onChange={(e) => change({ gratitude: e.target.value })}
          onBlur={() => void flush()}
          placeholder="Sekecil apa pun. Kopi yang enak, pesan dari teman, cuaca cerah."
        />
      </label>

      <label className="mt-5 block">
        <span className="label">Cerita hari ini</span>
        <textarea
          className="input min-h-56 resize-y font-display text-[1.05rem] leading-[1.8]"
          value={draft.content}
          maxLength={20000}
          onChange={(e) => change({ content: e.target.value })}
          onBlur={() => void flush()}
          placeholder="Apa yang terjadi? Apa yang kamu pelajari? Apa yang ingin diubah besok?"
        />
      </label>

      <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted" aria-live="polite">
          {state === "saving" ? "Menyimpan…" : state === "dirty" ? "Belum tersimpan" : exists.current ? "Tersimpan otomatis" : "Tulisanmu tersimpan otomatis"}
        </p>
        {entry && (
          <DeleteButton
            label="Hapus entri"
            onDelete={() => {
              pending.current = null;
              exists.current = false;
              setDraft({ mood: null, gratitude: "", content: "" });
              setState("saved");
              onDelete();
            }}
          />
        )}
      </div>
    </section>
  );
}

export default function JournalPage() {
  const today = useToday();
  const journal = useCollection<JournalEntry>("journal");
  const [date, setDate] = useState(today);

  const byDate = new Map(journal.data.map((j) => [j.date, j]));
  const entry = byDate.get(date);
  const last14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const moods30 = journal.data.filter((j) => j.mood !== null && j.date > addDays(today, -30) && j.date <= today);
  const avg = moods30.length === 0 ? null : moods30.reduce((s, j) => s + (j.mood ?? 0), 0) / moods30.length;
  let streak = 0;
  for (let d = byDate.has(today) ? today : addDays(today, -1); byDate.has(d); d = addDays(d, -1)) streak++;
  const history = [...journal.data]
    .filter((j) => j.content.trim() || j.gratitude.trim() || j.mood !== null)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 12);

  return (
    <>
      <PageHeader eyebrow={relativeDay(date, today)} title={<span className="capitalize">{fmtMedium(date)}</span>}>
        <div className="flex items-center gap-1">
          <IconButton label="Hari sebelumnya" onClick={() => setDate(addDays(date, -1))} className="border border-line bg-surface">
            <ChevronLeft className="size-5" aria-hidden />
          </IconButton>
          <input
            type="date"
            className="input !w-auto !rounded-full"
            value={date}
            max={today}
            onChange={(e) => e.target.value && e.target.value <= today && setDate(e.target.value)}
            aria-label="Pilih tanggal jurnal"
          />
          <IconButton label="Hari berikutnya" disabled={date >= today} onClick={() => setDate(addDays(date, 1))} className="border border-line bg-surface">
            <ChevronRight className="size-5" aria-hidden />
          </IconButton>
        </div>
        {date !== today && <Button onClick={() => setDate(today)}>Hari ini</Button>}
      </PageHeader>

      {journal.error ? (
        <ErrorState message={journal.error} onRetry={() => void journal.reload()} />
      ) : journal.loading ? (
        <SkeletonBlock rows={5} />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <Editor key={date} date={date} entry={entry} onDelete={() => entry && void journal.remove(entry.id)} />

          <div className="space-y-5">
            <Section
              className="anim-rise"
              title="Suasana hati 14 hari"
              action={avg !== null ? <span className="num text-sm text-muted">Rata-rata {avg.toFixed(1).replace(".", ",")} / 5</span> : undefined}
            >
              <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1">
                {last14.map((d) => {
                  const mood = byDate.get(d)?.mood ?? null;
                  const info = moodOf(mood);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDate(d)}
                      aria-label={`${fmtShort(d)}: ${info ? info.label : "belum diisi"}`}
                      title={`${fmtShort(d)}${info ? ` · ${info.label}` : ""}`}
                      className={cn("group flex flex-col items-center gap-1 rounded-lg py-1 transition hover:bg-sunken/60", d === date && "bg-sunken")}
                    >
                      <span className="flex h-24 w-full items-end justify-center">
                        <span
                          className="w-full max-w-4 rounded-full transition-[height] duration-500"
                          style={
                            mood
                              ? { height: `${mood * 20}%`, background: MOOD_COLOR[mood] }
                              : { height: 6, background: "var(--line)" }
                          }
                        />
                      </span>
                      <span className={cn("text-[10px]", d === today ? "font-semibold text-accent" : "text-muted")}>
                        {DAY_SHORT[weekdayOf(d)].slice(0, 1)}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-muted">
                <span>
                  <span className="num text-sm text-ink">{streak}</span> hari berturut-turut
                </span>
                <span>
                  <span className="num text-sm text-ink">{journal.data.length}</span> entri tersimpan
                </span>
              </div>
            </Section>

            <Section className="anim-rise" title="Entri sebelumnya">
              {history.length === 0 ? (
                <EmptyState compact icon={<Feather aria-hidden />} title="Belum ada entri" hint="Lima menit menulis tiap malam cukup untuk mulai mengenali pola harimu." />
              ) : (
                <ul className="-mx-1">
                  {history.map((j) => (
                    <li key={j.id}>
                      <button
                        type="button"
                        onClick={() => setDate(j.date)}
                        aria-current={j.date === date ? "true" : undefined}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-sunken/60",
                          j.date === date && "bg-sunken",
                        )}
                      >
                        <span className="mt-0.5 w-6 shrink-0 text-center text-lg leading-none" aria-hidden>
                          {moodOf(j.mood)?.emoji ?? "·"}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium capitalize">{fmtMedium(j.date)}</span>
                          <span className="line-clamp-2 text-[13px] text-muted">{j.content.trim() || j.gratitude.trim() || moodOf(j.mood)?.label}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </div>
      )}
    </>
  );
}
