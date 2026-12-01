"use client";

import { useState } from "react";
import { Download, Monitor, Moon, Sparkles, Sun, Trash2 } from "lucide-react";
import { Button, Modal, PageHeader, Section, Segmented } from "@/components/ui";
import { useToday } from "@/lib/dates";
import { setPrefs, systemAction, toast, useCollection, usePrefs } from "@/lib/store";
import type { Prefs } from "@/lib/store";
import { setTheme, useTheme } from "@/lib/theme";
import type { ResourceName } from "@/lib/types";

const COUNTS: { resource: ResourceName; label: string }[] = [
  { resource: "tasks", label: "Tugas" },
  { resource: "events", label: "Acara" },
  { resource: "habits", label: "Kebiasaan" },
  { resource: "notes", label: "Catatan" },
  { resource: "goals", label: "Tujuan" },
  { resource: "focus-sessions", label: "Sesi fokus" },
  { resource: "journal", label: "Entri jurnal" },
  { resource: "transactions", label: "Transaksi" },
];

function Count({ resource, label }: { resource: ResourceName; label: string }) {
  const { data, loading } = useCollection<{ id: number }>(resource);
  return (
    <div className="rounded-2xl bg-bg px-3 py-2.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="num font-display text-xl">{loading ? "…" : data.length}</dd>
    </div>
  );
}

function MinutesField({ label, field, max }: { label: string; field: "focusMin" | "shortMin" | "longMin"; max: number }) {
  const prefs = usePrefs();
  const [value, setValue] = useState(String(prefs[field]));
  const commit = () => {
    const n = Math.max(1, Math.min(max, Number(value) || 0));
    setValue(String(n));
    if (n !== prefs[field]) setPrefs({ [field]: n } as Partial<Prefs>);
  };
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="relative">
        <input
          className="input num !pr-14"
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 3))}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
        />
        <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted">menit</span>
      </div>
    </label>
  );
}

export default function SettingsPage() {
  const today = useToday();
  const prefs = usePrefs();
  const theme = useTheme();
  const tasks = useCollection<{ id: number }>("tasks");
  const events = useCollection<{ id: number }>("events");
  const habits = useCollection<{ id: number }>("habits");
  const notes = useCollection<{ id: number }>("notes");
  const [busy, setBusy] = useState<"seed" | "reset" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");

  const ready = !tasks.loading && !events.loading && !habits.loading && !notes.loading;
  const empty = ready && tasks.data.length + events.data.length + habits.data.length + notes.data.length === 0;

  const seed = async () => {
    setBusy("seed");
    try {
      await systemAction("seed", { today });
      setPrefs({ welcomeDismissed: true });
      toast.success("Contoh data dimuat.");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    setBusy("reset");
    try {
      await systemAction("reset");
      setPrefs({ welcomeDismissed: false });
      toast.success("Semua data dihapus. Ruang kerja kembali kosong.");
      setConfirming(false);
      setTyped("");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Preferensi" title="Pengaturan" />

      <div className="stagger max-w-3xl space-y-5">
        <Section title="Profil">
          <label className="block max-w-sm">
            <span className="label">Nama panggilan</span>
            <input
              className="input"
              value={prefs.name}
              maxLength={40}
              onChange={(e) => setPrefs({ name: e.target.value })}
              placeholder="Dipakai untuk sapaan di halaman Hari Ini"
              autoComplete="given-name"
            />
          </label>
        </Section>

        <Section title="Tampilan">
          <Segmented
            label="Tema"
            value={theme}
            onChange={setTheme}
            options={[
              { value: "system", label: <><Monitor className="size-4" aria-hidden />Ikuti perangkat</> },
              { value: "light", label: <><Sun className="size-4" aria-hidden />Terang</> },
              { value: "dark", label: <><Moon className="size-4" aria-hidden />Gelap</> },
            ]}
          />
        </Section>

        <Section title="Timer fokus">
          <div className="grid gap-4 sm:grid-cols-3">
            <MinutesField label="Sesi fokus" field="focusMin" max={180} />
            <MinutesField label="Istirahat pendek" field="shortMin" max={60} />
            <MinutesField label="Istirahat panjang" field="longMin" max={60} />
          </div>
          <label className="mt-4 flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={prefs.sound}
              onChange={(e) => setPrefs({ sound: e.target.checked })}
              className="size-5 rounded accent-[var(--accent)]"
            />
            Bunyikan bel saat sesi berakhir
          </label>
          <p className="mt-1 text-xs text-muted">Istirahat panjang muncul setiap empat sesi fokus. Durasi baru berlaku pada sesi berikutnya.</p>
        </Section>

        <Section title="Pintasan">
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            {[
              ["Ctrl / ⌘ + K", "Cari halaman, tambah tugas atau catatan dari mana saja"],
              ["Enter", "Menyimpan formulir dan tambah cepat"],
              ["Esc", "Menutup dialog"],
              ["Klik dua kali tanggal", "Membuat acara baru di kalender"],
            ].map(([key, desc]) => (
              <div key={key} className="flex items-start gap-3 rounded-2xl bg-bg p-3">
                <dt>
                  <kbd className="rounded-md border border-line bg-surface px-2 py-1 font-mono text-[11px] whitespace-nowrap">{key}</kbd>
                </dt>
                <dd className="text-muted">{desc}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title="Data">
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {COUNTS.map((c) => (
              <Count key={c.resource} {...c} />
            ))}
          </dl>
          <p className="mt-4 text-sm text-pretty text-muted">
            Tugas, acara, kebiasaan, catatan, dan lainnya tersimpan di database aplikasi. Nama, tema, dan durasi timer tersimpan di peramban ini.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href="/api/system/export"
              download
              className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 text-sm font-medium transition hover:bg-sunken"
            >
              <Download className="size-4" aria-hidden />
              Ekspor ke JSON
            </a>
            {empty && (
              <Button onClick={seed} disabled={busy !== null}>
                <Sparkles className="size-4" aria-hidden />
                {busy === "seed" ? "Memuat…" : "Muat contoh data"}
              </Button>
            )}
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={!ready || empty}
              className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-medium text-danger transition hover:bg-danger/10 disabled:pointer-events-none disabled:opacity-40"
            >
              <Trash2 className="size-4" aria-hidden />
              Hapus semua data
            </button>
          </div>
        </Section>
      </div>

      <Modal
        open={confirming}
        onClose={() => {
          setConfirming(false);
          setTyped("");
        }}
        title="Hapus semua data?"
      >
        <p className="text-sm text-pretty text-muted">
          Semua tugas, proyek, acara, kebiasaan, catatan, tujuan, sesi fokus, jurnal, dan transaksi akan dihapus permanen. Tindakan ini tidak bisa
          dibatalkan. Ekspor dulu bila ingin menyimpan cadangan.
        </p>
        <label className="mt-4 block">
          <span className="label">Ketik HAPUS untuk melanjutkan</span>
          <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoComplete="off" />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              setConfirming(false);
              setTyped("");
            }}
          >
            Batal
          </Button>
          <button
            type="button"
            onClick={reset}
            disabled={typed.trim().toUpperCase() !== "HAPUS" || busy !== null}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-danger px-5 text-sm font-medium text-bg transition hover:brightness-110 disabled:pointer-events-none disabled:opacity-40"
          >
            {busy === "reset" ? "Menghapus…" : "Hapus permanen"}
          </button>
        </div>
      </Modal>
    </>
  );
}
