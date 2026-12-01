"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarClock, Columns3, Flag, FolderCog, List, ListChecks, ListTodo, Plus, Search } from "lucide-react";
import { PRIORITY_COLOR, TaskEditor, TaskRow, completePatch, sortTasks } from "@/components/tasks";
import { Button, Check, ColorPicker, DeleteButton, EmptyState, ErrorState, Modal, PageHeader, Segmented, SkeletonBlock, cn } from "@/components/ui";
import { addDays, relativeDay, useToday } from "@/lib/dates";
import { useCollection } from "@/lib/store";
import { PRIORITY_LABEL, STATUS_LABEL, colorVar } from "@/lib/types";
import type { Project, Task, TaskStatus } from "@/lib/types";

type Filter = number | "all" | "none";
const STATUSES: TaskStatus[] = ["todo", "doing", "done"];

const statusPatch = (status: TaskStatus): Partial<Task> => ({
  status,
  completedAt: status === "done" ? new Date().toISOString() : null,
});

function ProjectRow({ project }: { project: Project }) {
  const projects = useCollection<Project>("projects");
  const [name, setName] = useState(project.name);
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-2xl bg-bg p-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={`Ubah warna proyek ${project.name}`}
          className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-sunken"
        >
          <span className="size-4 rounded-full" style={{ background: colorVar(project.color) }} />
        </button>
        <input
          className="input"
          value={name}
          maxLength={60}
          aria-label="Nama proyek"
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            const clean = name.trim();
            if (!clean) return setName(project.name);
            if (clean !== project.name) void projects.update(project.id, { name: clean });
          }}
        />
      </div>
      {open && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pl-1">
          <ColorPicker value={project.color} onChange={(color) => void projects.update(project.id, { color })} />
          <DeleteButton label="Hapus proyek" onDelete={() => void projects.remove(project.id)} />
        </div>
      )}
    </li>
  );
}

function ProjectManager({ open, onClose }: { open: boolean; onClose: () => void }) {
  const projects = useCollection<Project>("projects");
  const [name, setName] = useState("");
  const [color, setColor] = useState("sky");

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    const row = await projects.create({ name: clean, color });
    if (row) setName("");
  };

  return (
    <Modal open={open} onClose={onClose} title="Kelola proyek">
      <p className="mb-4 text-sm text-muted">
        Proyek mengelompokkan tugas. Menghapus proyek tidak menghapus tugasnya; tugas hanya menjadi tanpa proyek.
      </p>
      {projects.data.length > 0 && (
        <ul className="mb-5 space-y-2">
          {projects.data.map((p) => (
            <ProjectRow key={p.id} project={p} />
          ))}
        </ul>
      )}
      <form onSubmit={add} className="space-y-3 rounded-2xl border border-dashed border-line p-3">
        <label className="block">
          <span className="label">Proyek baru</span>
          <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Mis. Skripsi, Renovasi rumah" />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ColorPicker value={color} onChange={setColor} />
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            Tambah
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function TasksPage() {
  const today = useToday();
  const tasks = useCollection<Task>("tasks");
  const projects = useCollection<Project>("projects");

  const [view, setView] = useState<"list" | "board">("list");
  const [query, setQuery] = useState("");
  const [filterRaw, setFilter] = useState<Filter>("all");
  const [modal, setModal] = useState<Task | "new" | null>(null);
  const [managing, setManaging] = useState(false);
  const [quick, setQuick] = useState("");
  const [dragId, setDragId] = useState<number | null>(null);
  const [dropOn, setDropOn] = useState<TaskStatus | null>(null);

  const projectById = useMemo(() => new Map(projects.data.map((p) => [p.id, p])), [projects.data]);
  const filter: Filter = typeof filterRaw === "number" && !projectById.has(filterRaw) ? "all" : filterRaw;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.data.filter((t) => {
      if (filter === "none" && t.projectId !== null) return false;
      if (typeof filter === "number" && t.projectId !== filter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks.data, filter, query]);

  const open = visible.filter((t) => t.status !== "done");
  const done = visible
    .filter((t) => t.status === "done")
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const allOpen = tasks.data.filter((t) => t.status !== "done");
  const overdueCount = allOpen.filter((t) => t.dueDate !== null && t.dueDate < today).length;

  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);
  const groups = [
    { key: "overdue", label: "Terlambat", danger: true, items: open.filter((t) => t.dueDate !== null && t.dueDate < today) },
    { key: "today", label: "Hari ini", items: open.filter((t) => t.dueDate === today) },
    { key: "tomorrow", label: "Besok", items: open.filter((t) => t.dueDate === tomorrow) },
    { key: "week", label: "7 hari ke depan", items: open.filter((t) => t.dueDate !== null && t.dueDate > tomorrow && t.dueDate <= weekEnd) },
    { key: "later", label: "Nanti", items: open.filter((t) => t.dueDate !== null && t.dueDate > weekEnd) },
    { key: "none", label: "Tanpa tanggal", items: open.filter((t) => t.dueDate === null) },
  ].filter((g) => g.items.length > 0);

  const addQuick = async (e: FormEvent) => {
    e.preventDefault();
    const title = quick.trim();
    if (!title) return;
    setQuick("");
    await tasks.create({ title, projectId: typeof filter === "number" ? filter : null });
  };

  const row = (t: Task) => (
    <TaskRow
      key={t.id}
      task={t}
      today={today}
      project={t.projectId ? projectById.get(t.projectId) : undefined}
      onToggle={(d) => void tasks.update(t.id, completePatch(d))}
      onOpen={() => setModal(t)}
    />
  );

  const chip = (value: Filter, label: string, color?: string, count?: number) => (
    <button
      key={String(value)}
      type="button"
      aria-pressed={filter === value}
      onClick={() => setFilter(value)}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] transition",
        filter === value ? "border-ink bg-ink text-bg" : "border-line bg-surface text-muted hover:border-faint hover:text-ink",
      )}
    >
      {color && <span className="size-2 rounded-full" style={{ background: colorVar(color) }} />}
      {label}
      {count !== undefined && count > 0 && <span className="num opacity-70">{count}</span>}
    </button>
  );

  const loading = tasks.loading || projects.loading;
  const error = tasks.error ?? projects.error;
  const filtered = query.trim() !== "" || filter !== "all";

  return (
    <>
      <PageHeader
        eyebrow={
          loading || error
            ? "Rencana"
            : `${allOpen.length} terbuka${overdueCount > 0 ? ` · ${overdueCount} terlambat` : ""}`
        }
        title="Tugas"
      >
        <Segmented
          label="Tampilan"
          value={view}
          onChange={setView}
          options={[
            { value: "list", label: <><List className="size-4" aria-hidden />Daftar</> },
            { value: "board", label: <><Columns3 className="size-4" aria-hidden />Papan</> },
          ]}
        />
        <Button variant="primary" onClick={() => setModal("new")}>
          <Plus className="size-4" aria-hidden />
          Tugas baru
        </Button>
      </PageHeader>

      {error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            void tasks.reload();
            void projects.reload();
          }}
        />
      ) : loading ? (
        <SkeletonBlock rows={6} />
      ) : (
        <div className="anim-rise space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative md:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                className="input !rounded-full !pl-10"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari tugas"
                aria-label="Cari tugas"
              />
            </div>
            <div className="-mx-4 flex flex-1 items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
              {chip("all", "Semua")}
              {projects.data.map((p) => chip(p.id, p.name, p.color, allOpen.filter((t) => t.projectId === p.id).length))}
              {projects.data.length > 0 && chip("none", "Tanpa proyek")}
              <button
                type="button"
                onClick={() => setManaging(true)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] text-muted transition hover:bg-sunken hover:text-ink"
              >
                <FolderCog className="size-4" aria-hidden />
                {projects.data.length === 0 ? "Buat proyek" : "Kelola"}
              </button>
            </div>
          </div>

          {view === "list" ? (
            <div className="card p-3 sm:p-4">
              <form onSubmit={addQuick} className="flex gap-2">
                <input
                  className="input"
                  value={quick}
                  maxLength={200}
                  onChange={(e) => setQuick(e.target.value)}
                  placeholder={
                    typeof filter === "number"
                      ? `Tambah tugas ke ${projectById.get(filter)?.name ?? "proyek"}…`
                      : "Tambah tugas, lalu tekan Enter…"
                  }
                  aria-label="Tugas baru"
                />
                <Button type="submit" variant="primary" disabled={!quick.trim()} aria-label="Tambah tugas" className="px-4">
                  <Plus className="size-4" aria-hidden />
                </Button>
              </form>

              {groups.length === 0 && done.length === 0 ? (
                <EmptyState
                  icon={<ListTodo aria-hidden />}
                  title={filtered ? "Tidak ada tugas yang cocok" : "Daftar tugasmu masih kosong"}
                  hint={
                    filtered
                      ? "Coba kata kunci lain atau pilih proyek berbeda."
                      : "Tulis apa pun yang ada di kepala. Tanggal dan prioritas bisa menyusul."
                  }
                  action={
                    filtered ? (
                      <Button
                        onClick={() => {
                          setQuery("");
                          setFilter("all");
                        }}
                      >
                        Hapus filter
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="mt-2">
                  {groups.length === 0 && (
                    <EmptyState compact icon={<ListChecks aria-hidden />} title="Semua tugas di sini sudah selesai" />
                  )}
                  {groups.map((g) => (
                    <section key={g.key} className="mt-4 first:mt-3">
                      <h2 className={cn("eyebrow flex items-center gap-2 px-2.5 pb-1", g.danger && "text-danger")}>
                        {g.label}
                        <span className="num font-normal opacity-70">{g.items.length}</span>
                      </h2>
                      <ul>{[...g.items].sort(sortTasks).map(row)}</ul>
                    </section>
                  ))}
                  {done.length > 0 && (
                    <details className="mt-4 border-t border-line pt-2">
                      <summary className="flex min-h-11 list-none items-center gap-2 rounded-xl px-2.5 text-sm text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                        <ArrowRight className="size-3.5 transition [details[open]_&]:rotate-90" aria-hidden />
                        Selesai ({done.length})
                      </summary>
                      <ul>{done.slice(0, 50).map(row)}</ul>
                      {done.length > 50 && <p className="px-2.5 py-2 text-xs text-muted">Menampilkan 50 tugas terakhir yang selesai.</p>}
                    </details>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-3 lg:overflow-visible">
              {STATUSES.map((status, si) => {
                const items =
                  status === "done" ? done.slice(0, 20) : visible.filter((t) => t.status === status).sort(sortTasks);
                const total = status === "done" ? done.length : items.length;
                return (
                  <section
                    key={status}
                    aria-label={STATUS_LABEL[status]}
                    onDragOver={(e) => {
                      if (dragId === null) return;
                      e.preventDefault();
                      setDropOn(status);
                    }}
                    onDragLeave={() => setDropOn((cur) => (cur === status ? null : cur))}
                    onDrop={(e) => {
                      e.preventDefault();
                      const task = tasks.data.find((t) => t.id === dragId);
                      if (task && task.status !== status) void tasks.update(task.id, statusPatch(status));
                      setDragId(null);
                      setDropOn(null);
                    }}
                    className={cn(
                      "flex w-[82vw] max-w-sm shrink-0 snap-center flex-col rounded-3xl border bg-sunken/50 p-2.5 transition lg:w-auto lg:max-w-none",
                      dropOn === status ? "border-accent bg-accent/5" : "border-transparent",
                    )}
                  >
                    <h2 className="flex items-center gap-2 px-2 py-2 text-sm font-medium">
                      <span
                        className="size-2 rounded-full"
                        style={{ background: status === "todo" ? "var(--faint)" : status === "doing" ? "var(--accent)" : "var(--good)" }}
                      />
                      {STATUS_LABEL[status]}
                      <span className="num text-muted">{total}</span>
                    </h2>
                    <ul className="flex min-h-24 flex-1 flex-col gap-2">
                      {items.map((t) => {
                        const project = t.projectId ? projectById.get(t.projectId) : undefined;
                        const late = t.status !== "done" && t.dueDate !== null && t.dueDate < today;
                        const subDone = t.subtasks.filter((s) => s.done).length;
                        return (
                          <li
                            key={t.id}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.effectAllowed = "move";
                              e.dataTransfer.setData("text/plain", String(t.id));
                              setDragId(t.id);
                            }}
                            onDragEnd={() => {
                              setDragId(null);
                              setDropOn(null);
                            }}
                            className={cn(
                              "card cursor-grab rounded-2xl p-3 shadow-[0_1px_0_rgba(0,0,0,0.03)] transition active:cursor-grabbing",
                              dragId === t.id && "opacity-40",
                            )}
                          >
                            <div className="flex items-start gap-2.5">
                              <span className="mt-0.5">
                                <Check
                                  size={20}
                                  checked={t.status === "done"}
                                  label={t.status === "done" ? `Buka kembali "${t.title}"` : `Selesaikan "${t.title}"`}
                                  onChange={(d) => void tasks.update(t.id, completePatch(d))}
                                />
                              </span>
                              <button type="button" onClick={() => setModal(t)} className="min-w-0 flex-1 rounded-md text-left">
                                <span className={cn("block text-sm leading-snug break-words", t.status === "done" && "text-muted line-through")}>
                                  {t.title}
                                </span>
                              </button>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-[30px] text-xs text-muted">
                              {t.dueDate && (
                                <span className={cn("inline-flex items-center gap-1", late && "font-medium text-danger")}>
                                  <CalendarClock className="size-3.5" aria-hidden />
                                  {relativeDay(t.dueDate, today)}
                                </span>
                              )}
                              {project && (
                                <span className="inline-flex items-center gap-1.5">
                                  <span className="size-2 rounded-full" style={{ background: colorVar(project.color) }} />
                                  {project.name}
                                </span>
                              )}
                              {t.status !== "done" && (t.priority === "urgent" || t.priority === "high") && (
                                <span className="inline-flex items-center gap-1 font-medium" style={{ color: PRIORITY_COLOR[t.priority] }}>
                                  <Flag className="size-3.5" aria-hidden />
                                  {PRIORITY_LABEL[t.priority]}
                                </span>
                              )}
                              {t.subtasks.length > 0 && (
                                <span className="num inline-flex items-center gap-1">
                                  <ListChecks className="size-3.5" aria-hidden />
                                  {subDone}/{t.subtasks.length}
                                </span>
                              )}
                              <span className="ml-auto flex">
                                {si > 0 && (
                                  <button
                                    type="button"
                                    aria-label={`Pindahkan ke ${STATUS_LABEL[STATUSES[si - 1]]}`}
                                    title={`Ke ${STATUS_LABEL[STATUSES[si - 1]]}`}
                                    onClick={() => void tasks.update(t.id, statusPatch(STATUSES[si - 1]))}
                                    className="grid size-8 place-items-center rounded-full hover:bg-sunken hover:text-ink"
                                  >
                                    <ArrowLeft className="size-4" aria-hidden />
                                  </button>
                                )}
                                {si < STATUSES.length - 1 && (
                                  <button
                                    type="button"
                                    aria-label={`Pindahkan ke ${STATUS_LABEL[STATUSES[si + 1]]}`}
                                    title={`Ke ${STATUS_LABEL[STATUSES[si + 1]]}`}
                                    onClick={() => void tasks.update(t.id, statusPatch(STATUSES[si + 1]))}
                                    className="grid size-8 place-items-center rounded-full hover:bg-sunken hover:text-ink"
                                  >
                                    <ArrowRight className="size-4" aria-hidden />
                                  </button>
                                )}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                      {items.length === 0 && (
                        <li className="grid flex-1 place-items-center rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
                          {status === "todo" ? "Tidak ada yang menunggu" : status === "doing" ? "Seret tugas ke sini saat mulai dikerjakan" : "Belum ada yang selesai"}
                        </li>
                      )}
                    </ul>
                    {status === "done" && done.length > 20 && (
                      <p className="px-2 pt-2 text-xs text-muted">20 terakhir dari {done.length} tugas selesai.</p>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      <TaskEditor
        open={modal !== null}
        onClose={() => setModal(null)}
        task={modal === "new" ? null : modal}
        defaults={{ projectId: typeof filter === "number" ? filter : null }}
      />
      <ProjectManager open={managing} onClose={() => setManaging(false)} />
    </>
  );
}
