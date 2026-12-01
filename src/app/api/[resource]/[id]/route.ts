import { eq } from "drizzle-orm";
import { db } from "@/db";
import { RESOURCES, idColumn, isForeignKeyError, jsonError, parseBody } from "@/lib/resources";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ resource: string; id: string }> };

function parseId(raw: string): number | null {
  if (!/^\d{1,9}$/.test(raw)) return null;
  const id = Number(raw);
  return id > 0 ? id : null;
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { resource, id: rawId } = await params;
  const cfg = RESOURCES[resource];
  if (!cfg) return jsonError("Sumber data tidak ditemukan.", 404);
  const id = parseId(rawId);
  if (id === null) return jsonError("ID tidak valid.", 400);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Format data tidak valid.", 400);
  }
  const parsed = parseBody(cfg, body, true);
  if (!parsed.ok) return jsonError(parsed.error, 400);
  const values = parsed.values;

  if (resource === "tasks" && "status" in values) {
    values.completedAt = values.status === "done" ? new Date() : null;
  }
  if (resource === "notes") {
    values.updatedAt = new Date();
  }

  try {
    const [row] = await db
      .update(cfg.table)
      .set(values as never)
      .where(eq(idColumn(cfg.table), id))
      .returning();
    if (!row) return jsonError(`${cfg.label} tidak ditemukan. Mungkin sudah dihapus.`, 404);
    return Response.json(row);
  } catch (err) {
    if (isForeignKeyError(err)) return jsonError("Data terkait sudah tidak ada. Muat ulang halaman.", 400);
    console.error(`PATCH /api/${resource}/${id}`, err);
    return jsonError(`${cfg.label} gagal diperbarui. Coba lagi.`, 500);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { resource, id: rawId } = await params;
  const cfg = RESOURCES[resource];
  if (!cfg) return jsonError("Sumber data tidak ditemukan.", 404);
  const id = parseId(rawId);
  if (id === null) return jsonError("ID tidak valid.", 400);

  try {
    await db.delete(cfg.table).where(eq(idColumn(cfg.table), id));
    return Response.json({ ok: true });
  } catch (err) {
    console.error(`DELETE /api/${resource}/${id}`, err);
    return jsonError(`${cfg.label} gagal dihapus. Coba lagi.`, 500);
  }
}
