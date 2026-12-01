import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import {
  events,
  focusSessions,
  goals,
  habitLogs,
  habits,
  journalEntries,
  notes,
  projects,
  tasks,
  transactions,
} from "@/db/schema";

type Spec =
  | { kind: "string"; max: number; required?: boolean }
  | { kind: "enum"; values: readonly string[] }
  | { kind: "int"; min: number; max: number; nullable?: boolean; required?: boolean }
  | { kind: "bool" }
  | { kind: "date"; nullable?: boolean; required?: boolean }
  | { kind: "time" }
  | { kind: "ref"; required?: boolean }
  | { kind: "subtasks" }
  | { kind: "weekdays" };

export type ResourceConfig = {
  table: PgTable;
  label: string;
  fields: Record<string, Spec>;
  check?: (values: Record<string, unknown>) => string | null;
};

const COLOR_VALUES = ["ember", "amber", "moss", "teal", "sky", "indigo", "plum", "rose", "stone"] as const;
const color: Spec = { kind: "enum", values: COLOR_VALUES };

export const RESOURCES: Record<string, ResourceConfig> = {
  projects: {
    table: projects,
    label: "Proyek",
    fields: { name: { kind: "string", max: 60, required: true }, color },
  },
  tasks: {
    table: tasks,
    label: "Tugas",
    fields: {
      title: { kind: "string", max: 200, required: true },
      notes: { kind: "string", max: 5000 },
      status: { kind: "enum", values: ["todo", "doing", "done"] },
      priority: { kind: "enum", values: ["low", "medium", "high", "urgent"] },
      dueDate: { kind: "date", nullable: true },
      projectId: { kind: "ref" },
      subtasks: { kind: "subtasks" },
    },
  },
  events: {
    table: events,
    label: "Acara",
    fields: {
      title: { kind: "string", max: 200, required: true },
      description: { kind: "string", max: 2000 },
      location: { kind: "string", max: 200 },
      date: { kind: "date", required: true },
      startTime: { kind: "time" },
      endTime: { kind: "time" },
      color,
    },
    check: (v) => {
      if (typeof v.startTime === "string" && typeof v.endTime === "string" && v.endTime <= v.startTime) {
        return "Jam selesai harus setelah jam mulai.";
      }
      if (v.startTime === null && typeof v.endTime === "string") {
        return "Isi jam mulai terlebih dahulu.";
      }
      return null;
    },
  },
  habits: {
    table: habits,
    label: "Kebiasaan",
    fields: {
      name: { kind: "string", max: 80, required: true },
      emoji: { kind: "string", max: 8 },
      color,
      days: { kind: "weekdays" },
      archived: { kind: "bool" },
    },
  },
  "habit-logs": {
    table: habitLogs,
    label: "Catatan kebiasaan",
    fields: {
      habitId: { kind: "ref", required: true },
      date: { kind: "date", required: true },
    },
  },
  notes: {
    table: notes,
    label: "Catatan",
    fields: {
      title: { kind: "string", max: 200 },
      content: { kind: "string", max: 50000 },
      color,
      pinned: { kind: "bool" },
    },
  },
  goals: {
    table: goals,
    label: "Tujuan",
    fields: {
      title: { kind: "string", max: 200, required: true },
      description: { kind: "string", max: 2000 },
      category: { kind: "string", max: 40 },
      target: { kind: "int", min: 1, max: 1_000_000_000 },
      current: { kind: "int", min: 0, max: 1_000_000_000 },
      unit: { kind: "string", max: 20 },
      deadline: { kind: "date", nullable: true },
    },
  },
  "focus-sessions": {
    table: focusSessions,
    label: "Sesi fokus",
    fields: {
      minutes: { kind: "int", min: 1, max: 600, required: true },
      date: { kind: "date", required: true },
      label: { kind: "string", max: 200 },
      taskId: { kind: "ref" },
    },
  },
  journal: {
    table: journalEntries,
    label: "Jurnal",
    fields: {
      date: { kind: "date", required: true },
      mood: { kind: "int", min: 1, max: 5, nullable: true },
      gratitude: { kind: "string", max: 5000 },
      content: { kind: "string", max: 20000 },
    },
  },
  transactions: {
    table: transactions,
    label: "Transaksi",
    fields: {
      type: { kind: "enum", values: ["income", "expense"] },
      amount: { kind: "int", min: 1, max: 1_000_000_000_000, required: true },
      category: { kind: "string", max: 40 },
      note: { kind: "string", max: 200 },
      date: { kind: "date", required: true },
    },
  },
};

export const idColumn = (table: PgTable) => (table as unknown as { id: AnyPgColumn }).id;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

type ParseResult = { ok: true; values: Record<string, unknown> } | { ok: false; error: string };

/** Memvalidasi badan permintaan. Hanya kolom yang terdaftar yang diteruskan ke database. */
export function parseBody(cfg: ResourceConfig, body: unknown, partial: boolean): ParseResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "Format data tidak valid." };
  }
  const input = body as Record<string, unknown>;
  const values: Record<string, unknown> = {};

  for (const [key, spec] of Object.entries(cfg.fields)) {
    const raw = input[key];
    const required = "required" in spec && spec.required === true;
    if (raw === undefined) {
      if (!partial && required) return { ok: false, error: `Kolom "${key}" wajib diisi.` };
      continue;
    }
    const bad = (why: string): ParseResult => ({ ok: false, error: `Kolom "${key}" ${why}.` });

    switch (spec.kind) {
      case "string": {
        if (typeof raw !== "string") return bad("harus berupa teks");
        const text = required ? raw.trim() : raw;
        if (required && text.length === 0) return bad("tidak boleh kosong");
        if (text.length > spec.max) return bad(`maksimal ${spec.max} karakter`);
        values[key] = text;
        break;
      }
      case "enum":
        if (typeof raw !== "string" || !spec.values.includes(raw)) return bad("berisi pilihan yang tidak dikenal");
        values[key] = raw;
        break;
      case "int":
        if (raw === null && spec.nullable) {
          values[key] = null;
          break;
        }
        if (typeof raw !== "number" || !Number.isInteger(raw)) return bad("harus berupa bilangan bulat");
        if (raw < spec.min || raw > spec.max) return bad(`harus di antara ${spec.min} dan ${spec.max}`);
        values[key] = raw;
        break;
      case "bool":
        if (typeof raw !== "boolean") return bad("harus benar atau salah");
        values[key] = raw;
        break;
      case "date":
        if (raw === null && spec.nullable) {
          values[key] = null;
          break;
        }
        if (!isValidDate(raw)) return bad("harus berupa tanggal yang valid");
        values[key] = raw;
        break;
      case "time":
        if (raw === null || raw === "") {
          values[key] = null;
          break;
        }
        if (typeof raw !== "string" || !TIME_RE.test(raw)) return bad("harus berformat JJ:MM");
        values[key] = raw;
        break;
      case "ref":
        if (raw === null && !required) {
          values[key] = null;
          break;
        }
        if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 1) return bad("tidak valid");
        values[key] = raw;
        break;
      case "subtasks": {
        if (!Array.isArray(raw) || raw.length > 50) return bad("tidak valid");
        const list = [];
        for (const item of raw) {
          if (typeof item !== "object" || item === null) return bad("tidak valid");
          const s = item as Record<string, unknown>;
          if (typeof s.id !== "string" || typeof s.text !== "string" || typeof s.done !== "boolean") {
            return bad("tidak valid");
          }
          if (s.text.length > 200 || s.id.length > 40) return bad("terlalu panjang");
          list.push({ id: s.id, text: s.text, done: s.done });
        }
        values[key] = list;
        break;
      }
      case "weekdays": {
        if (!Array.isArray(raw) || raw.length === 0) return bad("minimal berisi satu hari");
        if (!raw.every((d) => typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6)) {
          return bad("tidak valid");
        }
        values[key] = [...new Set(raw as number[])].sort((a, b) => a - b);
        break;
      }
    }
  }

  if (partial && Object.keys(values).length === 0) {
    return { ok: false, error: "Tidak ada perubahan yang dikirim." };
  }
  const problem = cfg.check?.(values) ?? null;
  if (problem) return { ok: false, error: problem };
  return { ok: true, values };
}

/** Kesalahan PostgreSQL untuk referensi yang tidak ada (mis. proyek sudah dihapus). */
export function isForeignKeyError(err: unknown): boolean {
  let current: unknown = err;
  for (let i = 0; i < 4 && typeof current === "object" && current !== null; i++) {
    if ((current as { code?: unknown }).code === "23503") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

export const jsonError = (error: string, status: number) => Response.json({ error }, { status });
