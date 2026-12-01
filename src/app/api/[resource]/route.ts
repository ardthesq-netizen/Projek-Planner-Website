import { asc, and, eq } from "drizzle-orm";
import { db } from "@/db";
import { habitLogs, journalEntries } from "@/db/schema";
import { RESOURCES, idColumn, isForeignKeyError, jsonError, parseBody } from "@/lib/resources";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ resource: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { resource } = await params;
  const cfg = RESOURCES[resource];
  if (!cfg) return jsonError("Sumber data tidak ditemukan.", 404);
  try {
    const rows = await db.select().from(cfg.table).orderBy(asc(idColumn(cfg.table)));
    return Response.json(rows);
  } catch (err) {
    console.error(`GET /api/${resource}`, err);
    return jsonError("Gagal memuat data dari server.", 500);
  }
}

export async function POST(req: Request, { params }: Ctx) {
  const { resource } = await params;
  const cfg = RESOURCES[resource];
  if (!cfg) return jsonError("Sumber data tidak ditemukan.", 404);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Format data tidak valid.", 400);
  }
  const parsed = parseBody(cfg, body, false);
  if (!parsed.ok) return jsonError(parsed.error, 400);
  const values = parsed.values;

  try {
    if (resource === "tasks" && values.status === "done") {
      values.completedAt = new Date();
    }

    // Satu centang per kebiasaan per hari: permintaan ganda mengembalikan baris yang sama.
    if (resource === "habit-logs") {
      const [created] = await db
        .insert(habitLogs)
        .values(values as typeof habitLogs.$inferInsert)
        .onConflictDoNothing()
        .returning();
      if (created) return Response.json(created, { status: 201 });
      const [existing] = await db
        .select()
        .from(habitLogs)
        .where(and(eq(habitLogs.habitId, values.habitId as number), eq(habitLogs.date, values.date as string)));
      return Response.json(existing, { status: 200 });
    }

    // Satu entri jurnal per tanggal: menyimpan ulang berarti memperbarui.
    if (resource === "journal") {
      const { date: _date, ...rest } = values;
      void _date;
      const [row] = await db
        .insert(journalEntries)
        .values(values as typeof journalEntries.$inferInsert)
        .onConflictDoUpdate({
          target: journalEntries.date,
          set: Object.keys(rest).length > 0 ? rest : { date: values.date as string },
        })
        .returning();
      return Response.json(row, { status: 201 });
    }

    const [row] = await db
      .insert(cfg.table)
      .values(values as never)
      .returning();
    return Response.json(row, { status: 201 });
  } catch (err) {
    // Tugas yang ditautkan ke sesi fokus bisa saja sudah dihapus: simpan sesinya tanpa tautan.
    if (isForeignKeyError(err) && resource === "focus-sessions" && values.taskId != null) {
      try {
        const [row] = await db
          .insert(cfg.table)
          .values({ ...values, taskId: null } as never)
          .returning();
        return Response.json(row, { status: 201 });
      } catch (retryErr) {
        console.error(`POST /api/${resource} (retry)`, retryErr);
        return jsonError(`${cfg.label} gagal disimpan. Coba lagi.`, 500);
      }
    }
    if (isForeignKeyError(err)) return jsonError("Data terkait sudah tidak ada. Muat ulang halaman.", 400);
    console.error(`POST /api/${resource}`, err);
    return jsonError(`${cfg.label} gagal disimpan. Coba lagi.`, 500);
  }
}
