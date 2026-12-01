"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { CalendarClock, Flag, ListChecks, Plus, X } from "lucide-react";
import { Button, Check, DeleteButton, Field, Modal, Segmented, cn } from "@/components/ui";
import { addDays, relativeDay } from "@/lib/dates";
import { useCollection } from "@/lib/store";
import { PRIORITY_LABEL, PRIORITY_RANK, STATUS_LABEL, colorVar } from "@/lib/types";
import type { Priority, Project, Subtask, Task, TaskStatus } from "@/lib/types";

export const PRIORITY_COLOR: Record<Priority, string> = {
  urgent: "var(--danger)",
  high: "var(--warn)",
  medium: "var(--muted)",
  low: "var(--faint)",
};

/** Patch optimistis untuk centang selesai (server menetapkan completedAt yang sebenarnya). */
export const completePatch = (done: boolean): Partial<Task> => ({
  status: done ? "done" : "todo",
  completedAt: done ? new Date().toISOString() : null,
});

export const sortTasks = (a: Task, b: Task) =>
  PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
  (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") ||
  a.id - b.id;

export function TaskRow({
  task,
  project,
  today,
  onToggle,
  onOpen,
  hideDate,
}: {
  task: Task;
  project?: Project;
  today: string;
  onToggle: (done: boolean) => void;
  onOpen: () => void;
  hideDate?: boolean;
}) {
  const done = task.status === "done";
  const overdue = !done && task.dueDate !== null && task.dueDate < today;
  const subDone = task.subtasks.filter((s) => s.done).length;
  const showPriority = !done && (task.priority === "urgent" || task.priority === "high");

  return (
    <li className="group flex items-start gap-3 rounded-2xl px-2.5 py-2.5 transition hover:bg-sunken/60">
      <span className="mt-0.5">
        <Check
          checked={done}
          onChange={onToggle}
          label={done ? `Tandai "${task.title}" belum selesai` : `Selesaikan "${task.title}"`}
        />
      </span>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 rounded-lg text-left">
        <span
          className={cn(
            "block text-[0.95rem] leading-snug break-words",
            done && "text-muted line-through decoration-faint",
          )}
        >
          {task.title}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted empty:hidden">
          {!hideDate && task.dueDate && (
            <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-danger")}>
              <CalendarClock className="size-3.5" aria-hidden />
              {overdue ? `Terlambat · ${relativeDay(task.dueDate, today)}` : relativeDay(task.dueDate, today)}
            </span>
          )}
          {hideDate && overdue && task.dueDate && (
            <span className="inline-flex items-center gap-1 font-medium text-danger">
              <CalendarClock className="size-3.5" aria-hidden />
              {relativeDay(task.dueDate, today)}
            </span>
          )}
          {project && (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: colorVar(project.color) }} />
              {project.name}
            </span>
          )}
          {showPriority && (
            <span className="inline-flex items-center gap-1 font-medium" style={{ color: PRIORITY_COLOR[task.priority] }}>
              <Flag className="size-3.5" aria-hidden />
              {PRIORITY_LABEL[task.priority]}
            </span>
          )}
          {task.status === "doing" && <span className="rounded-full bg-sunken px-2 py-0.5 text-ink">Dikerjakan</span>}
          {task.subtasks.length > 0 && (
            <span className="num inline-flex items-center gap-1">
              <ListChecks className="size-3.5" aria-hidden />
              {subDone}/{task.subtasks.length}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

export function TaskEditor({
  open,
  onClose,
  task,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  defaults?: Partial<Task>;
}) {
  return (
    <Modal open={open} onClose={onClose} title={task ? "Ubah tugas" : "Tugas baru"}>
      <TaskForm task={task ?? null} defaults={defaults} onClose={onClose} />
    </Modal>
  );
}

const newId = () => Math.random().toString(36).slice(2, 10);

function TaskForm({ task, defaults, onClose }: { task: Task | null; defaults?: Partial<Task>; onClose: () => void }) {
  const tasks = useCollection<Task>("tasks");
  const projects = useCollection<Project>("projects");
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  const init = task ?? defaults ?? {};
  const [title, setTitle] = useState(init.title ?? "");
  const [notes, setNotes] = useState(init.notes ?? "");
  const [dueDate, setDueDate] = useState(init.dueDate ?? "");
  const [priority, setPriority] = useState<Priority>(init.priority ?? "medium");
  const [status, setStatus] = useState<TaskStatus>(init.status ?? "todo");
  const [projectId, setProjectId] = useState<number | null>(init.projectId ?? null);
  const [subtasks, setSubtasks] = useState<Subtask[]>(init.subtasks ?? []);
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const addStep = () => {
    const text = step.trim();
    if (!text) return;
    if (subtasks.length >= 50) return setError("Maksimal 50 langkah per tugas.");
    setSubtasks([...subtasks, { id: newId(), text: text.slice(0, 200), done: false }]);
    setStep("");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return setError("Judul tugas belum diisi.");
    setError("");
    setSaving(true);
    const base = { title: clean, notes, priority, dueDate: dueDate || null, projectId, subtasks };
    let ok: boolean;
    if (task) {
      const statusChanged = status !== task.status;
      ok = await tasks.update(task.id, {
        ...base,
        ...(statusChanged ? { status, completedAt: status === "done" ? new Date().toISOString() : null } : {}),
      });
    } else {
      ok = (await tasks.create({ ...base, status })) !== null;
    }
    setSaving(false);
    if (ok) onClose();
  };

  const dateChips = [
    { label: "Hari ini", value: todayStr },
    { label: "Besok", value: addDays(todayStr, 1) },
    { label: "Minggu depan", value: addDays(todayStr, 7) },
    { label: "Tanpa tanggal", value: "" },
  ];

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Judul">
        <input
          autoFocus={!task}
          className="input"
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Apa yang perlu dikerjakan?"
        />
      </Field>

      <div>
        <Field label="Jatuh tempo">
          <input type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </Field>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {dateChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => setDueDate(chip.value)}
              className={cn(
                "h-8 rounded-full border px-3 text-xs transition",
                dueDate === chip.value ? "border-ink bg-ink text-bg" : "border-line text-muted hover:border-faint hover:text-ink",
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Prioritas</span>
        <Segmented
          full
          label="Prioritas"
          value={priority}
          onChange={setPriority}
          options={(["low", "medium", "high", "urgent"] as Priority[]).map((p) => ({
            value: p,
            label: (
              <>
                <span className="size-2 rounded-full" style={{ background: PRIORITY_COLOR[p] }} />
                {PRIORITY_LABEL[p]}
              </>
            ),
          }))}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Proyek">
          <select
            className="input"
            value={projectId ?? ""}
            onChange={(e) => setProjectId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Tanpa proyek</option>
            {projects.data.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
            {(["todo", "doing", "done"] as TaskStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div>
        <span className="label">Langkah-langkah</span>
        {subtasks.length > 0 && (
          <ul className="mb-2 space-y-1">
            {subtasks.map((s) => (
              <li key={s.id} className="flex items-center gap-2.5 rounded-xl bg-bg py-1 pr-1 pl-3">
                <Check
                  size={18}
                  checked={s.done}
                  label={`Langkah: ${s.text}`}
                  onChange={(done) => setSubtasks(subtasks.map((x) => (x.id === s.id ? { ...x, done } : x)))}
                />
                <span className={cn("min-w-0 flex-1 text-sm break-words", s.done && "text-muted line-through")}>{s.text}</span>
                <button
                  type="button"
                  aria-label={`Hapus langkah ${s.text}`}
                  onClick={() => setSubtasks(subtasks.filter((x) => x.id !== s.id))}
                  className="grid size-9 place-items-center rounded-full text-muted hover:bg-sunken hover:text-ink"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <input
            className="input"
            value={step}
            maxLength={200}
            onChange={(e) => setStep(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addStep();
              }
            }}
            placeholder="Tambah langkah kecil…"
            aria-label="Langkah baru"
          />
          <Button onClick={addStep} disabled={!step.trim()} aria-label="Tambah langkah" className="px-3.5">
            <Plus className="size-4" aria-hidden />
          </Button>
        </div>
      </div>

      <Field label="Catatan">
        <textarea
          className="input min-h-20 resize-y"
          value={notes}
          maxLength={5000}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Detail, tautan, atau konteks tambahan"
        />
      </Field>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {task ? (
          <DeleteButton
            onDelete={() => {
              void tasks.remove(task.id);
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
            {saving ? "Menyimpan…" : task ? "Simpan" : "Tambah tugas"}
          </Button>
        </div>
      </div>
    </form>
  );
}
