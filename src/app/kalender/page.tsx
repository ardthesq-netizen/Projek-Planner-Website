"use client";

import { useMemo, useState } from "react";
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, ListChecks, MapPin, Plus } from "lucide-react";
import { EventEditor, sortEvents } from "@/components/events";
import { TaskEditor, TaskRow, completePatch, sortTasks } from "@/components/tasks";
import { Button, EmptyState, ErrorState, IconButton, PageHeader, Segmented, SkeletonBlock, cn } from "@/components/ui";
import {
  DAY_SHORT,
  WEEK_ORDER,
  addDays,
  addMonths,
  fmtMedium,
  fmtMonth,
  fmtShort,
  fmtTime,
  monthGrid,
  relativeDay,
  toMinutes,
  useToday,
  weekDates,
  weekdayOf,
} from "@/lib/dates";
import { useCollection } from "@/lib/store";
import { colorVar, tint } from "@/lib/types";
import type { CalendarEvent, Project, Task } from "@/lib/types";

const ROW = 52;
const pad = (n: number) => String(n).padStart(2, "0");
const endOf = (e: CalendarEvent) => (e.endTime ? toMinutes(e.endTime) : toMinutes(e.startTime ?? "00:00") + 60);

/** Menempatkan acara yang bertabrakan ke kolom berdampingan. */
function layoutDay(events: CalendarEvent[]) {
  const timed = events
    .filter((e) => e.startTime)
    .map((e) => ({ event: e, start: toMinutes(e.startTime as string), end: endOf(e) }))
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const columns: number[] = [];
  const placed = timed.map((item) => {
    let col = columns.findIndex((end) => end <= item.start);
    if (col === -1) {
      col = columns.length;
      columns.push(item.end);
    } else {
      columns[col] = item.end;
    }
    return { ...item, col };
  });
  return placed.map((p) => ({ ...p, cols: columns.length }));
}

type EventModal = { event: CalendarEvent | null; defaults?: Partial<CalendarEvent> } | null;

export default function CalendarPage() {
  const today = useToday();
  const events = useCollection<CalendarEvent>("events");
  const tasks = useCollection<Task>("tasks");
  const projects = useCollection<Project>("projects");

  const [view, setView] = useState<"month" | "week">("month");
  const [cursor, setCursor] = useState(today);
  const [selected, setSelected] = useState(today);
  const [eventModal, setEventModal] = useState<EventModal>(null);
  const [taskModal, setTaskModal] = useState<Task | "new" | null>(null);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of [...events.data].sort(sortEvents)) {
      const list = map.get(e.date);
      if (list) list.push(e);
      else map.set(e.date, [e]);
    }
    return map;
  }, [events.data]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of [...tasks.data].sort(sortTasks)) {
      if (!t.dueDate) continue;
      const list = map.get(t.dueDate);
      if (list) list.push(t);
      else map.set(t.dueDate, [t]);
    }
    return map;
  }, [tasks.data]);

  const projectById = useMemo(() => new Map(projects.data.map((p) => [p.id, p])), [projects.data]);

  const days = weekDates(cursor);
  const grid = monthGrid(cursor);
  const month = cursor.slice(0, 7);

  const move = (dir: 1 | -1) => {
    const next = view === "month" ? addMonths(cursor, dir) : addDays(cursor, dir * 7);
    setCursor(next);
    if (view === "week") setSelected(addDays(selected, dir * 7));
  };
  const pick = (date: string) => {
    setSelected(date);
    if (date.slice(0, 7) !== month || view === "week") setCursor(date);
  };
  const newEvent = (date: string, hour?: number) =>
    setEventModal({
      event: null,
      defaults:
        hour === undefined
          ? { date, startTime: "09:00", endTime: "10:00" }
          : { date, startTime: `${pad(hour)}:00`, endTime: hour >= 23 ? "23:59" : `${pad(hour + 1)}:00` },
    });

  const title =
    view === "month"
      ? fmtMonth(cursor)
      : days[0].slice(0, 7) === days[6].slice(0, 7)
        ? `${Number(days[0].slice(8))}–${fmtShort(days[6])} ${days[6].slice(0, 4)}`
        : `${fmtShort(days[0])} – ${fmtShort(days[6])} ${days[6].slice(0, 4)}`;

  const dayEvents = eventsByDate.get(selected) ?? [];
  const dayTasks = tasksByDate.get(selected) ?? [];
  const upcoming = events.data
    .filter((e) => e.date > today && e.date !== selected)
    .sort(sortEvents)
    .slice(0, 4);

  // Rentang jam tampilan minggu menyesuaikan acara paling pagi dan paling malam.
  const weekTimed = days.flatMap((d) => (eventsByDate.get(d) ?? []).filter((e) => e.startTime));
  const startHour = Math.min(7, ...weekTimed.map((e) => Math.floor(toMinutes(e.startTime as string) / 60)));
  const endHour = Math.min(24, Math.max(21, ...weekTimed.map((e) => Math.ceil(endOf(e) / 60))));
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nowTop = ((nowMin - startHour * 60) / 60) * ROW;

  const loading = events.loading || tasks.loading || projects.loading;
  const error = events.error ?? tasks.error ?? projects.error;

  return (
    <>
      <PageHeader eyebrow="Kalender" title={<span className="capitalize">{title}</span>}>
        <div className="flex items-center gap-1">
          <IconButton label={view === "month" ? "Bulan sebelumnya" : "Minggu sebelumnya"} onClick={() => move(-1)} className="border border-line bg-surface">
            <ChevronLeft className="size-5" aria-hidden />
          </IconButton>
          <Button
            onClick={() => {
              setCursor(today);
              setSelected(today);
            }}
            className="h-10 px-4"
          >
            Hari ini
          </Button>
          <IconButton label={view === "month" ? "Bulan berikutnya" : "Minggu berikutnya"} onClick={() => move(1)} className="border border-line bg-surface">
            <ChevronRight className="size-5" aria-hidden />
          </IconButton>
        </div>
        <Segmented
          label="Tampilan kalender"
          value={view}
          onChange={(v) => {
            setView(v);
            setCursor(selected);
          }}
          options={[
            { value: "month", label: "Bulan" },
            { value: "week", label: "Minggu" },
          ]}
        />
        <Button variant="primary" onClick={() => newEvent(selected)}>
          <Plus className="size-4" aria-hidden />
          Acara
        </Button>
      </PageHeader>

      {error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            void events.reload();
            void tasks.reload();
            void projects.reload();
          }}
        />
      ) : loading ? (
        <SkeletonBlock rows={6} />
      ) : (
        <div className="anim-rise grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
          {view === "month" ? (
            <div className="card overflow-hidden">
              <div className="grid grid-cols-7 border-b border-line">
                {WEEK_ORDER.map((d) => (
                  <div key={d} className={cn("eyebrow py-2.5 text-center text-[0.65rem]", d === 0 && "text-accent")}>
                    {DAY_SHORT[d]}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-px bg-line">
                {grid.map((d) => {
                  const inMonth = d.slice(0, 7) === month;
                  const isToday = d === today;
                  const isSelected = d === selected;
                  const evs = eventsByDate.get(d) ?? [];
                  const tks = (tasksByDate.get(d) ?? []).filter((t) => t.status !== "done");
                  const items = [
                    ...evs.map((e) => ({ key: `e${e.id}`, label: e.title, color: e.color, time: e.startTime, task: false })),
                    ...tks.map((t) => ({ key: `t${t.id}`, label: t.title, color: "stone", time: null, task: true })),
                  ];
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => pick(d)}
                      onDoubleClick={() => newEvent(d)}
                      aria-pressed={isSelected}
                      aria-label={`${fmtMedium(d)}: ${evs.length} acara, ${tks.length} tugas`}
                      className={cn(
                        "relative flex min-h-[3.75rem] min-w-0 flex-col gap-1 overflow-hidden p-1 text-left transition sm:min-h-[6.75rem] sm:p-1.5",
                        inMonth ? "bg-surface hover:bg-bg" : "bg-bg text-faint hover:bg-sunken/60",
                        isSelected && "z-10 ring-2 ring-accent ring-inset",
                      )}
                    >
                      <span
                        className={cn(
                          "num grid size-7 place-items-center self-center rounded-full text-[13px] sm:self-start",
                          isToday && "bg-accent font-semibold text-accent-ink",
                        )}
                      >
                        {Number(d.slice(8))}
                      </span>
                      <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                        {items.slice(0, 3).map((it) => (
                          <span
                            key={it.key}
                            className={cn(
                              "flex min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] leading-4",
                              inMonth ? "text-ink" : "text-muted",
                              it.task && "border border-dashed border-line",
                            )}
                            style={it.task ? undefined : { background: tint(it.color, 20) }}
                          >
                            {it.task ? (
                              <ListChecks className="size-3 shrink-0 text-muted" aria-hidden />
                            ) : (
                              <span className="size-1.5 shrink-0 rounded-full" style={{ background: colorVar(it.color) }} />
                            )}
                            <span className="min-w-0 truncate">
                              {it.time && <span className="num text-muted">{fmtTime(it.time)} </span>}
                              {it.label}
                            </span>
                          </span>
                        ))}
                        {items.length > 3 && <span className="px-1.5 text-[11px] text-muted">+{items.length - 3} lagi</span>}
                      </span>
                      <span className="flex flex-wrap justify-center gap-0.5 sm:hidden">
                        {items.slice(0, 4).map((it) => (
                          <span
                            key={it.key}
                            className="size-1.5 rounded-full"
                            style={{ background: it.task ? "var(--faint)" : colorVar(it.color) }}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[44rem]">
                  <div className="grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] border-b border-line">
                    <div />
                    {days.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => pick(d)}
                        aria-pressed={d === selected}
                        aria-label={fmtMedium(d)}
                        className={cn(
                          "flex flex-col items-center gap-1 border-l border-line py-2 transition hover:bg-bg",
                          d === selected && "bg-accent/5",
                        )}
                      >
                        <span className={cn("eyebrow text-[0.65rem]", weekdayOf(d) === 0 && "text-accent")}>{DAY_SHORT[weekdayOf(d)]}</span>
                        <span
                          className={cn(
                            "num grid size-8 place-items-center rounded-full font-display text-lg",
                            d === today && "bg-accent text-accent-ink",
                          )}
                        >
                          {Number(d.slice(8))}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] border-b border-line">
                    <div className="px-1 py-2 text-right text-[10px] leading-tight text-muted">Seharian</div>
                    {days.map((d) => {
                      const allDay = (eventsByDate.get(d) ?? []).filter((e) => !e.startTime);
                      const due = (tasksByDate.get(d) ?? []).filter((t) => t.status !== "done");
                      return (
                        <div key={d} className="flex min-h-9 flex-col gap-0.5 border-l border-line p-1">
                          {allDay.map((e) => (
                            <button
                              key={e.id}
                              type="button"
                              onClick={() => setEventModal({ event: e })}
                              className="truncate rounded-md px-1.5 py-1 text-left text-[11px] leading-4"
                              style={{ background: tint(e.color, 22), borderLeft: `3px solid ${colorVar(e.color)}` }}
                            >
                              {e.title}
                            </button>
                          ))}
                          {due.slice(0, 3).map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setTaskModal(t)}
                              className="flex items-center gap-1 truncate rounded-md border border-dashed border-line px-1.5 py-1 text-left text-[11px] leading-4"
                            >
                              <ListChecks className="size-3 shrink-0 text-muted" aria-hidden />
                              <span className="truncate">{t.title}</span>
                            </button>
                          ))}
                          {due.length > 3 && (
                            <button type="button" onClick={() => pick(d)} className="px-1.5 text-left text-[11px] text-muted hover:text-ink">
                              +{due.length - 3} tugas
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))]">
                    <div>
                      {hours.map((h) => (
                        <div key={h} className="num relative text-right text-[11px] text-muted" style={{ height: ROW }}>
                          <span className="absolute -top-2 right-2">{h > startHour ? `${pad(h)}.00` : ""}</span>
                        </div>
                      ))}
                    </div>
                    {days.map((d) => (
                      <div key={d} className={cn("relative border-l border-line", d === selected && "bg-accent/[0.04]")} style={{ height: hours.length * ROW }}>
                        {hours.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => newEvent(d, h)}
                            aria-label={`Acara baru ${fmtMedium(d)} pukul ${pad(h)}.00`}
                            className="block w-full border-b border-line/70 transition hover:bg-sunken/50"
                            style={{ height: ROW }}
                          />
                        ))}
                        {layoutDay(eventsByDate.get(d) ?? []).map(({ event: e, start, end, col, cols }) => (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => setEventModal({ event: e })}
                            className="absolute z-10 overflow-hidden rounded-lg px-1.5 py-1 text-left transition hover:brightness-95"
                            style={{
                              top: ((start - startHour * 60) / 60) * ROW + 1,
                              height: Math.max(24, ((end - start) / 60) * ROW - 3),
                              left: `calc(${(col / cols) * 100}% + 2px)`,
                              width: `calc(${100 / cols}% - 4px)`,
                              background: tint(e.color, 24),
                              borderLeft: `3px solid ${colorVar(e.color)}`,
                            }}
                          >
                            <span className="block truncate text-[11px] leading-4 font-medium">{e.title}</span>
                            {end - start >= 45 && (
                              <span className="num block truncate text-[10px] leading-4 text-muted">
                                {fmtTime(e.startTime)}
                                {e.endTime && `–${fmtTime(e.endTime)}`}
                              </span>
                            )}
                          </button>
                        ))}
                        {d === today && nowTop >= 0 && nowTop <= hours.length * ROW && (
                          <div className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: nowTop - 4 }} aria-hidden>
                            <span className="-ml-1 size-2 rounded-full bg-accent" />
                            <span className="h-[2px] flex-1 bg-accent" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <aside className="space-y-5" aria-label="Agenda tanggal terpilih">
            <section className="card p-4 sm:p-5">
              <p className="eyebrow">{relativeDay(selected, today)}</p>
              <h2 className="mt-1 font-display text-[1.35rem] leading-tight capitalize">{fmtMedium(selected)}</h2>
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => newEvent(selected)}>
                  <CalendarPlus className="size-4" aria-hidden />
                  Acara
                </Button>
                <Button size="sm" onClick={() => setTaskModal("new")}>
                  <Plus className="size-4" aria-hidden />
                  Tugas
                </Button>
              </div>

              {dayEvents.length === 0 && dayTasks.length === 0 ? (
                <EmptyState compact icon={<CalendarDays aria-hidden />} title="Belum ada agenda" hint="Klik dua kali pada tanggal di kalender untuk membuat acara dengan cepat." />
              ) : (
                <div className="mt-4 space-y-4">
                  {dayEvents.length > 0 && (
                    <ul className="space-y-1.5">
                      {dayEvents.map((e) => (
                        <li key={e.id}>
                          <button
                            type="button"
                            onClick={() => setEventModal({ event: e })}
                            className="flex w-full gap-3 rounded-2xl p-2.5 text-left transition hover:brightness-[0.97]"
                            style={{ background: tint(e.color, 14) }}
                          >
                            <span className="w-1 shrink-0 rounded-full" style={{ background: colorVar(e.color) }} />
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm leading-5 font-medium break-words">{e.title}</span>
                              <span className="num mt-0.5 block font-mono text-[11px] text-muted">
                                {e.startTime ? `${fmtTime(e.startTime)}${e.endTime ? `–${fmtTime(e.endTime)}` : ""}` : "Sepanjang hari"}
                              </span>
                              {e.location && (
                                <span className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                                  <MapPin className="size-3 shrink-0" aria-hidden />
                                  <span className="truncate">{e.location}</span>
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {dayTasks.length > 0 && (
                    <div>
                      <p className="eyebrow px-2.5 pb-1">Tugas jatuh tempo</p>
                      <ul>
                        {dayTasks.map((t) => (
                          <TaskRow
                            key={t.id}
                            task={t}
                            today={today}
                            hideDate
                            project={t.projectId ? projectById.get(t.projectId) : undefined}
                            onToggle={(done) => void tasks.update(t.id, completePatch(done))}
                            onOpen={() => setTaskModal(t)}
                          />
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>

            {upcoming.length > 0 && (
              <section className="card p-4 sm:p-5">
                <h2 className="font-display text-[1.15rem]">Mendatang</h2>
                <ul className="mt-2">
                  {upcoming.map((e) => (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => pick(e.date)}
                        className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-sunken/60"
                      >
                        <span className="size-2 shrink-0 rounded-full" style={{ background: colorVar(e.color) }} />
                        <span className="min-w-0 flex-1 truncate text-sm">{e.title}</span>
                        <span className="shrink-0 text-xs text-muted">{relativeDay(e.date, today)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      )}

      <EventEditor
        open={eventModal !== null}
        onClose={() => setEventModal(null)}
        event={eventModal?.event ?? null}
        defaults={eventModal?.defaults}
      />
      <TaskEditor
        open={taskModal !== null}
        onClose={() => setTaskModal(null)}
        task={taskModal === "new" ? null : taskModal}
        defaults={{ dueDate: selected }}
      />
    </>
  );
}
