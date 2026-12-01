import { count } from "drizzle-orm";
import { db } from "@/db";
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
import { isValidDate, jsonError } from "@/lib/resources";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ action: string }> };

const shift = (date: string, days: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};
const sub = (text: string, done = false) => ({ id: Math.random().toString(36).slice(2, 10), text, done });

export async function GET(_req: Request, { params }: Ctx) {
  const { action } = await params;
  if (action !== "export") return jsonError("Tidak ditemukan.", 404);
  try {
    const data = {
      diekspor: new Date().toISOString(),
      projects: await db.select().from(projects),
      tasks: await db.select().from(tasks),
      events: await db.select().from(events),
      habits: await db.select().from(habits),
      habitLogs: await db.select().from(habitLogs),
      notes: await db.select().from(notes),
      goals: await db.select().from(goals),
      focusSessions: await db.select().from(focusSessions),
      journalEntries: await db.select().from(journalEntries),
      transactions: await db.select().from(transactions),
    };
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="teratur-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch (err) {
    console.error("export", err);
    return jsonError("Gagal mengekspor data.", 500);
  }
}

export async function POST(req: Request, { params }: Ctx) {
  const { action } = await params;

  if (action === "reset") {
    try {
      await db.transaction(async (tx) => {
        await tx.delete(habitLogs);
        await tx.delete(focusSessions);
        await tx.delete(tasks);
        await tx.delete(projects);
        await tx.delete(habits);
        await tx.delete(events);
        await tx.delete(notes);
        await tx.delete(goals);
        await tx.delete(journalEntries);
        await tx.delete(transactions);
      });
      return Response.json({ ok: true });
    } catch (err) {
      console.error("reset", err);
      return jsonError("Gagal menghapus data.", 500);
    }
  }

  if (action !== "seed") return jsonError("Tidak ditemukan.", 404);

  let today: unknown;
  try {
    today = ((await req.json()) as { today?: unknown }).today;
  } catch {
    return jsonError("Format data tidak valid.", 400);
  }
  if (!isValidDate(today)) return jsonError("Tanggal hari ini tidak valid.", 400);
  const t = today;

  try {
    const [[a], [b], [c], [d]] = await Promise.all([
      db.select({ n: count() }).from(tasks),
      db.select({ n: count() }).from(events),
      db.select({ n: count() }).from(habits),
      db.select({ n: count() }).from(notes),
    ]);
    if (a.n + b.n + c.n + d.n > 0) {
      return jsonError("Contoh data hanya bisa dimuat saat ruang kerja masih kosong.", 409);
    }

    await db.transaction(async (tx) => {
      const [kerja, pribadi, belajar, rumah] = await tx
        .insert(projects)
        .values([
          { name: "Pekerjaan", color: "sky" },
          { name: "Pribadi", color: "moss" },
          { name: "Belajar", color: "indigo" },
          { name: "Rumah", color: "amber" },
        ])
        .returning();

      const now = new Date();
      const yesterday = new Date(now.getTime() - 86_400_000);
      const insertedTasks = await tx
        .insert(tasks)
        .values([
          {
            title: "Kirim laporan bulanan ke atasan",
            priority: "urgent",
            status: "doing",
            dueDate: t,
            projectId: kerja.id,
            notes: "Lampirkan grafik pertumbuhan dan ringkasan satu halaman.",
            subtasks: [sub("Kumpulkan angka penjualan", true), sub("Buat grafik", true), sub("Tulis ringkasan")],
          },
          { title: "Balas email dari vendor percetakan", priority: "high", dueDate: t, projectId: kerja.id },
          { title: "Bayar tagihan listrik", priority: "high", dueDate: shift(t, -1), projectId: rumah.id },
          { title: "Belanja mingguan", priority: "medium", dueDate: t, projectId: rumah.id, subtasks: [sub("Sayur dan buah"), sub("Beras"), sub("Sabun cuci")] },
          { title: "Siapkan materi presentasi klien", priority: "high", status: "doing", dueDate: shift(t, 3), projectId: kerja.id },
          { title: "Selesaikan modul 15: Generics", priority: "medium", dueDate: shift(t, 1), projectId: belajar.id },
          { title: "Telepon Ibu", priority: "medium", dueDate: shift(t, 1), projectId: pribadi.id },
          { title: "Servis motor", priority: "low", dueDate: shift(t, 6), projectId: rumah.id },
          { title: "Rapikan folder unduhan", priority: "low", projectId: pribadi.id },
          { title: "Cari hadiah ulang tahun untuk Ibu", priority: "medium", dueDate: shift(t, 2), projectId: pribadi.id },
          { title: "Review pull request Rani", priority: "medium", status: "done", dueDate: t, projectId: kerja.id, completedAt: now },
          { title: "Perpanjang langganan domain", priority: "medium", status: "done", dueDate: shift(t, -1), projectId: kerja.id, completedAt: yesterday },
          { title: "Lari pagi 3 km", priority: "low", status: "done", dueDate: t, projectId: pribadi.id, completedAt: now },
        ])
        .returning();

      await tx.insert(events).values([
        { title: "Rapat mingguan tim", date: t, startTime: "09:00", endTime: "10:00", color: "sky", location: "Ruang Merapi" },
        { title: "Makan siang dengan Dimas", date: t, startTime: "12:30", endTime: "13:30", color: "amber", location: "Warung Bu Sri" },
        { title: "Kelas yoga", date: t, startTime: "18:30", endTime: "19:30", color: "moss" },
        { title: "Sesi mentoring", date: shift(t, 1), startTime: "15:00", endTime: "16:00", color: "indigo", description: "Bahas rencana karier 6 bulan ke depan." },
        { title: "Ulang tahun Ibu", date: shift(t, 2), color: "rose" },
        { title: "Presentasi ke klien", date: shift(t, 4), startTime: "10:00", endTime: "11:30", color: "ember", location: "Kantor klien, Sudirman" },
        { title: "Periksa gigi", date: shift(t, 5), startTime: "16:00", endTime: "17:00", color: "teal" },
        { title: "Futsal bareng teman kantor", date: shift(t, -2), startTime: "19:00", endTime: "21:00", color: "moss" },
        { title: "Arisan keluarga", date: shift(t, 9), startTime: "11:00", endTime: "14:00", color: "plum" },
      ]);

      const insertedHabits = await tx
        .insert(habits)
        .values([
          { name: "Minum 8 gelas air", emoji: "💧", color: "sky" },
          { name: "Baca 20 halaman", emoji: "📖", color: "indigo" },
          { name: "Olahraga 30 menit", emoji: "🏃", color: "ember", days: [1, 3, 5, 6] },
          { name: "Meditasi 10 menit", emoji: "🧘", color: "moss" },
          { name: "Tidur sebelum 23.00", emoji: "🌙", color: "plum" },
        ])
        .returning();

      const logs: { habitId: number; date: string }[] = [];
      insertedHabits.forEach((habit, hi) => {
        for (let back = 1; back <= 34; back++) {
          const date = shift(t, -back);
          const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
          if (!habit.days.includes(dow)) continue;
          // Pola tetap (bukan acak) supaya rangkaian hari terlihat realistis.
          const miss = (back * 7 + hi * 5) % (6 + hi) === 0 || (back > 9 && (back + hi) % 4 === 0);
          if (!miss) logs.push({ habitId: habit.id, date });
        }
      });
      logs.push({ habitId: insertedHabits[0].id, date: t }, { habitId: insertedHabits[3].id, date: t });
      await tx.insert(habitLogs).values(logs);

      await tx.insert(notes).values([
        {
          title: "Ide konten bulan ini",
          content: "- Tips mengatur waktu untuk pekerja lepas\n- Review buku Atomic Habits\n- Cerita di balik proyek terakhir\n- Daftar alat kerja favorit",
          color: "amber",
          pinned: true,
        },
        {
          title: "Catatan rapat tim",
          content: "Target kuartal: rilis versi 2 sebelum akhir bulan.\n\nYang perlu saya tindak lanjuti:\n1. Kirim estimasi ke Rani\n2. Jadwalkan uji coba dengan 5 pengguna",
          color: "sky",
          pinned: true,
        },
        { title: "Daftar buku ingin dibaca", content: "Filosofi Teras\nDeep Work\nLaut Bercerita\nThe Psychology of Money", color: "moss" },
        { title: "Resep nasi goreng kampung", content: "Bawang merah, bawang putih, cabai rawit, terasi. Nasi dingin semalam. Api besar, kecap di akhir.", color: "rose" },
      ]);

      await tx.insert(goals).values([
        { title: "Baca 12 buku tahun ini", category: "Belajar", target: 12, current: 5, unit: "buku", description: "Satu buku per bulan." },
        { title: "Dana darurat 6 bulan", category: "Keuangan", target: 30, current: 18, unit: "juta", deadline: shift(t, 160) },
        { title: "Lari 5 km tanpa berhenti", category: "Kesehatan", target: 5, current: 3, unit: "km", deadline: shift(t, 45) },
        { title: "Selesaikan kursus TypeScript", category: "Belajar", target: 40, current: 14, unit: "modul", deadline: shift(t, 60) },
      ]);

      const focusTask = insertedTasks[0].id;
      await tx.insert(focusSessions).values([
        { minutes: 25, date: t, label: "Laporan bulanan", taskId: focusTask },
        { minutes: 25, date: t, label: "Laporan bulanan", taskId: focusTask },
        { minutes: 25, date: shift(t, -1), label: "Belajar TypeScript" },
        { minutes: 50, date: shift(t, -1), label: "Materi presentasi" },
        { minutes: 25, date: shift(t, -2), label: "Menulis" },
        { minutes: 75, date: shift(t, -3), label: "Materi presentasi" },
        { minutes: 50, date: shift(t, -4), label: "Belajar TypeScript" },
        { minutes: 25, date: shift(t, -5), label: "Membaca" },
        { minutes: 100, date: shift(t, -6), label: "Laporan bulanan" },
      ]);

      await tx.insert(journalEntries).values([
        { date: shift(t, -1), mood: 4, gratitude: "Makan malam bersama keluarga. Cuaca cerah seharian.", content: "Hari yang produktif. Dua sesi fokus panjang untuk materi presentasi, dan akhirnya domain diperpanjang juga." },
        { date: shift(t, -2), mood: 5, gratitude: "Futsal dengan teman-teman kantor.", content: "Badan pegal tapi senang. Perlu lebih sering bergerak." },
        { date: shift(t, -3), mood: 3, gratitude: "Kopi pagi yang enak.", content: "Agak lelah, banyak rapat. Besok mau blok waktu pagi untuk kerja mendalam." },
        { date: shift(t, -4), mood: 4, gratitude: "Selesai satu modul kursus.", content: "" },
        { date: shift(t, -5), mood: 2, gratitude: "Tidur siang sebentar.", content: "Kurang tidur semalam, fokus berantakan." },
        { date: shift(t, -6), mood: 4, gratitude: "Laporan hampir beres.", content: "" },
      ]);

      const monthStart = `${t.slice(0, 8)}01`;
      const inMonth = (back: number) => {
        const date = shift(t, -back);
        return date < monthStart ? monthStart : date;
      };
      await tx.insert(transactions).values([
        { type: "income", amount: 8_500_000, category: "Gaji", note: "Gaji bulanan", date: monthStart },
        { type: "income", amount: 1_200_000, category: "Lepas", note: "Proyek desain logo", date: inMonth(3) },
        { type: "expense", amount: 1_800_000, category: "Tempat tinggal", note: "Sewa kos", date: monthStart },
        { type: "expense", amount: 325_000, category: "Belanja", note: "Belanja mingguan", date: inMonth(6) },
        { type: "expense", amount: 48_000, category: "Makan", note: "Makan siang", date: inMonth(1) },
        { type: "expense", amount: 35_000, category: "Makan", note: "Kopi dan roti", date: t },
        { type: "expense", amount: 150_000, category: "Transportasi", note: "Bensin dan parkir", date: inMonth(4) },
        { type: "expense", amount: 280_000, category: "Tagihan", note: "Internet", date: inMonth(8) },
        { type: "expense", amount: 120_000, category: "Hiburan", note: "Nonton bioskop", date: inMonth(2) },
        { type: "expense", amount: 89_000, category: "Belajar", note: "Buku digital", date: inMonth(5) },
      ]);
    });

    return Response.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("seed", err);
    return jsonError("Gagal memuat contoh data.", 500);
  }
}
