import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// Tanggal kalender disimpan sebagai teks "YYYY-MM-DD" supaya tidak bergeser
// karena zona waktu server. Yang menentukan "hari ini" adalah peramban pengguna.

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export type Subtask = { id: string; text: string; done: boolean };

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull().default("ember"),
  createdAt: createdAt(),
});

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("todo"),
  priority: text("priority").notNull().default("medium"),
  dueDate: text("due_date"),
  projectId: integer("project_id").references(() => projects.id, { onDelete: "set null" }),
  subtasks: jsonb("subtasks").$type<Subtask[]>().notNull().default([]),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  location: text("location").notNull().default(""),
  date: text("date").notNull(),
  startTime: text("start_time"),
  endTime: text("end_time"),
  color: text("color").notNull().default("sky"),
  createdAt: createdAt(),
});

export const habits = pgTable("habits", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull().default("✦"),
  color: text("color").notNull().default("moss"),
  days: jsonb("days").$type<number[]>().notNull().default([0, 1, 2, 3, 4, 5, 6]),
  archived: boolean("archived").notNull().default(false),
  createdAt: createdAt(),
});

export const habitLogs = pgTable(
  "habit_logs",
  {
    id: serial("id").primaryKey(),
    habitId: integer("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
  },
  (t) => [uniqueIndex("habit_logs_habit_date").on(t.habitId, t.date)],
);

export const notes = pgTable("notes", {
  id: serial("id").primaryKey(),
  title: text("title").notNull().default(""),
  content: text("content").notNull().default(""),
  color: text("color").notNull().default("stone"),
  pinned: boolean("pinned").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const goals = pgTable("goals", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  category: text("category").notNull().default("Pribadi"),
  target: integer("target").notNull().default(100),
  current: integer("current").notNull().default(0),
  unit: text("unit").notNull().default("%"),
  deadline: text("deadline"),
  createdAt: createdAt(),
});

export const focusSessions = pgTable("focus_sessions", {
  id: serial("id").primaryKey(),
  minutes: integer("minutes").notNull(),
  date: text("date").notNull(),
  label: text("label").notNull().default(""),
  taskId: integer("task_id").references(() => tasks.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const journalEntries = pgTable(
  "journal_entries",
  {
    id: serial("id").primaryKey(),
    date: text("date").notNull(),
    mood: integer("mood"),
    gratitude: text("gratitude").notNull().default(""),
    content: text("content").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("journal_entries_date").on(t.date)],
);

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  type: text("type").notNull().default("expense"),
  amount: bigint("amount", { mode: "number" }).notNull(),
  category: text("category").notNull().default("Lainnya"),
  note: text("note").notNull().default(""),
  date: text("date").notNull(),
  createdAt: createdAt(),
});
