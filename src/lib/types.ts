// Bentuk data seperti yang diterima peramban (timestamp sudah menjadi string ISO).

export type Subtask = { id: string; text: string; done: boolean };

export type TaskStatus = "todo" | "doing" | "done";
export type Priority = "low" | "medium" | "high" | "urgent";

export interface Project {
  id: number;
  name: string;
  color: string;
  createdAt: string;
}

export interface Task {
  id: number;
  title: string;
  notes: string;
  status: TaskStatus;
  priority: Priority;
  dueDate: string | null;
  projectId: number | null;
  subtasks: Subtask[];
  completedAt: string | null;
  createdAt: string;
}

export interface CalendarEvent {
  id: number;
  title: string;
  description: string;
  location: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  color: string;
  createdAt: string;
}

export interface Habit {
  id: number;
  name: string;
  emoji: string;
  color: string;
  days: number[];
  archived: boolean;
  createdAt: string;
}

export interface HabitLog {
  id: number;
  habitId: number;
  date: string;
}

export interface Note {
  id: number;
  title: string;
  content: string;
  color: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Goal {
  id: number;
  title: string;
  description: string;
  category: string;
  target: number;
  current: number;
  unit: string;
  deadline: string | null;
  createdAt: string;
}

export interface FocusSession {
  id: number;
  minutes: number;
  date: string;
  label: string;
  taskId: number | null;
  createdAt: string;
}

export interface JournalEntry {
  id: number;
  date: string;
  mood: number | null;
  gratitude: string;
  content: string;
  createdAt: string;
}

export interface Transaction {
  id: number;
  type: "income" | "expense";
  amount: number;
  category: string;
  note: string;
  date: string;
  createdAt: string;
}

export type ResourceName =
  | "projects"
  | "tasks"
  | "events"
  | "habits"
  | "habit-logs"
  | "notes"
  | "goals"
  | "focus-sessions"
  | "journal"
  | "transactions";

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Rendah",
  medium: "Sedang",
  high: "Tinggi",
  urgent: "Mendesak",
};

export const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "Belum mulai",
  doing: "Dikerjakan",
  done: "Selesai",
};

export const COLORS = ["ember", "amber", "moss", "teal", "sky", "indigo", "plum", "rose", "stone"] as const;
export type ColorKey = (typeof COLORS)[number];

export const COLOR_LABEL: Record<ColorKey, string> = {
  ember: "Bara",
  amber: "Kunyit",
  moss: "Lumut",
  teal: "Toska",
  sky: "Langit",
  indigo: "Nila",
  plum: "Anggur",
  rose: "Mawar",
  stone: "Batu",
};

export const colorVar = (key: string) =>
  `var(--c-${(COLORS as readonly string[]).includes(key) ? key : "stone"})`;

/** Latar lembut dari warna palet yang tetap terbaca di tema terang maupun gelap. */
export const tint = (key: string, pct = 16) =>
  `color-mix(in oklab, ${colorVar(key)} ${pct}%, var(--surface))`;
