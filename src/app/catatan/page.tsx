"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Pin, PinOff, Plus, Search, StickyNote } from "lucide-react";
import { Button, ColorPicker, DeleteButton, EmptyState, ErrorState, IconButton, PageHeader, SkeletonBlock, cn } from "@/components/ui";
import { timeAgo } from "@/lib/dates";
import { useCollection } from "@/lib/store";
import { colorVar, tint } from "@/lib/types";
import type { Note } from "@/lib/types";

type SaveState = "saved" | "dirty" | "saving";

function NoteEditor({ note, onBack, onDeleted }: { note: Note; onBack: () => void; onDeleted: () => void }) {
  const { update, remove } = useCollection<Note>("notes");
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [state, setState] = useState<SaveState>("saved");
  const pending = useRef<{ title: string; content: string } | null>(null);
  const timer = useRef<number | null>(null);

  const flush = useCallback(async () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    const draft = pending.current;
    if (!draft) return;
    pending.current = null;
    setState("saving");
    const ok = await update(note.id, draft);
    if (!ok) {
      pending.current = pending.current ?? draft;
      setState("dirty");
    } else if (!pending.current) {
      setState("saved");
    }
  }, [note.id, update]);

  const schedule = (draft: { title: string; content: string }) => {
    pending.current = draft;
    setState("dirty");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), 700);
  };

  // Simpan perubahan yang belum terkirim saat berpindah catatan atau halaman.
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
      const draft = pending.current;
      pending.current = null;
      if (draft) void update(note.id, draft);
    },
    [note.id, update],
  );

  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div
      className="card anim-rise flex min-h-[calc(100dvh-13rem)] flex-col overflow-hidden lg:min-h-[calc(100dvh-14rem)]"
      style={{ borderTop: `4px solid ${colorVar(note.color)}` }}
    >
      <div className="flex items-center gap-1 px-2 pt-2 sm:px-3">
        <IconButton label="Kembali ke daftar" onClick={onBack} className="lg:hidden">
          <ArrowLeft className="size-5" aria-hidden />
        </IconButton>
        <p className="flex-1 px-2 text-xs text-muted" aria-live="polite">
          {state === "saved" ? `Tersimpan · diubah ${timeAgo(note.updatedAt)}` : state === "saving" ? "Menyimpan…" : "Belum tersimpan"}
        </p>
        <IconButton
          label={note.pinned ? "Lepas sematan" : "Sematkan catatan"}
          onClick={() => void update(note.id, { pinned: !note.pinned })}
          className={cn(note.pinned && "text-accent")}
        >
          {note.pinned ? <PinOff className="size-[18px]" aria-hidden /> : <Pin className="size-[18px]" aria-hidden />}
        </IconButton>
        <DeleteButton
          onDelete={() => {
            pending.current = null;
            void remove(note.id);
            onDeleted();
          }}
        />
      </div>
      <input
        value={title}
        maxLength={200}
        onChange={(e) => {
          setTitle(e.target.value);
          schedule({ title: e.target.value, content });
        }}
        placeholder="Judul"
        aria-label="Judul catatan"
        className="mt-2 w-full bg-transparent px-5 font-display text-[1.7rem] leading-tight outline-none placeholder:text-faint sm:px-7"
      />
      <textarea
        value={content}
        maxLength={50000}
        onChange={(e) => {
          setContent(e.target.value);
          schedule({ title, content: e.target.value });
        }}
        onBlur={() => void flush()}
        placeholder="Mulai menulis…"
        aria-label="Isi catatan"
        className="min-h-64 w-full flex-1 resize-none bg-transparent px-5 py-3 text-[1rem] leading-[1.75] outline-none placeholder:text-faint sm:px-7"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 sm:px-5">
        <ColorPicker value={note.color} onChange={(color) => void update(note.id, { color })} />
        <span className="num px-2 text-xs text-muted">
          {words} kata · {content.length} karakter
        </span>
      </div>
    </div>
  );
}

export default function NotesPage() {
  const notes = useCollection<Note>("notes");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    const id = Number(new URLSearchParams(window.location.search).get("id"));
    return Number.isInteger(id) && id > 0 ? id : null;
  });

  const q = query.trim().toLowerCase();
  const list = notes.data
    .filter((n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  const current = notes.data.find((n) => n.id === selectedId) ?? null;

  const create = async () => {
    setCreating(true);
    const row = await notes.create({ title: "", content: "" });
    setCreating(false);
    if (row) {
      setQuery("");
      setSelectedId(row.id);
    }
  };

  return (
    <>
      <PageHeader eyebrow={notes.loading || notes.error ? "Simpan" : `${notes.data.length} catatan`} title="Catatan">
        <Button variant="primary" onClick={create} disabled={creating}>
          <Plus className="size-4" aria-hidden />
          Catatan baru
        </Button>
      </PageHeader>

      {notes.error ? (
        <ErrorState message={notes.error} onRetry={() => void notes.reload()} />
      ) : notes.loading ? (
        <SkeletonBlock rows={5} />
      ) : notes.data.length === 0 ? (
        <div className="card anim-rise">
          <EmptyState
            icon={<StickyNote aria-hidden />}
            title="Belum ada catatan"
            hint="Tempat untuk ide, daftar, notulen rapat, atau apa pun yang tidak ingin kamu lupakan."
            action={
              <Button variant="primary" onClick={create} disabled={creating}>
                <Plus className="size-4" aria-hidden />
                Tulis catatan pertama
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
          <div className={cn("space-y-3", current && "hidden lg:block")}>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                className="input !rounded-full !pl-10"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari catatan"
                aria-label="Cari catatan"
              />
            </div>
            {list.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-muted">Tidak ada catatan yang cocok dengan “{query.trim()}”.</p>
            ) : (
              <ul className="space-y-2 lg:max-h-[calc(100dvh-17rem)] lg:overflow-y-auto lg:pr-1">
                {list.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(n.id)}
                      aria-current={n.id === selectedId ? "true" : undefined}
                      className={cn(
                        "block w-full rounded-2xl border p-3.5 text-left transition hover:-translate-y-px",
                        n.id === selectedId ? "border-ink" : "border-transparent",
                      )}
                      style={{ background: tint(n.color, 15) }}
                    >
                      <span className="flex items-center gap-1.5">
                        {n.pinned && <Pin className="size-3.5 shrink-0" style={{ color: colorVar(n.color) }} aria-label="Tersemat" />}
                        <span className={cn("truncate text-[0.95rem] font-medium", !n.title && "text-muted")}>{n.title || "Tanpa judul"}</span>
                      </span>
                      {n.content && <span className="mt-1 line-clamp-2 text-[13px] leading-snug whitespace-pre-line text-muted">{n.content}</span>}
                      <span className="mt-2 block text-[11px] text-muted">{timeAgo(n.updatedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {current ? (
            <NoteEditor key={current.id} note={current} onBack={() => setSelectedId(null)} onDeleted={() => setSelectedId(null)} />
          ) : (
            <div className="card hidden min-h-[24rem] place-items-center lg:grid">
              <EmptyState icon={<StickyNote aria-hidden />} title="Pilih catatan untuk dibaca" hint="Atau buat yang baru dengan tombol di kanan atas." />
            </div>
          )}
        </div>
      )}
    </>
  );
}
