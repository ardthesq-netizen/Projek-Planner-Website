"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Button, ColorPicker, DeleteButton, Field, Modal } from "@/components/ui";
import { useCollection } from "@/lib/store";
import type { CalendarEvent } from "@/lib/types";

export const sortEvents = (a: CalendarEvent, b: CalendarEvent) =>
  a.date.localeCompare(b.date) || (a.startTime ?? "").localeCompare(b.startTime ?? "") || a.id - b.id;

export function EventEditor({
  open,
  onClose,
  event,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  event?: CalendarEvent | null;
  defaults?: Partial<CalendarEvent>;
}) {
  return (
    <Modal open={open} onClose={onClose} title={event ? "Ubah acara" : "Acara baru"}>
      <EventForm event={event ?? null} defaults={defaults} onClose={onClose} />
    </Modal>
  );
}

function EventForm({
  event,
  defaults,
  onClose,
}: {
  event: CalendarEvent | null;
  defaults?: Partial<CalendarEvent>;
  onClose: () => void;
}) {
  const events = useCollection<CalendarEvent>("events");
  const init = event ?? defaults ?? {};
  const [title, setTitle] = useState(init.title ?? "");
  const [date, setDate] = useState(init.date ?? "");
  const [allDay, setAllDay] = useState(event ? !event.startTime : !defaults?.startTime);
  const [startTime, setStartTime] = useState(init.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(init.endTime ?? (init.startTime ? "" : "10:00"));
  const [location, setLocation] = useState(init.location ?? "");
  const [description, setDescription] = useState(init.description ?? "");
  const [color, setColor] = useState(init.color ?? "sky");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return setError("Nama acara belum diisi.");
    if (!date) return setError("Pilih tanggal acara.");
    if (!allDay && !startTime) return setError("Isi jam mulai, atau tandai sebagai acara sepanjang hari.");
    if (!allDay && endTime && endTime <= startTime) return setError("Jam selesai harus setelah jam mulai.");
    setError("");
    setSaving(true);
    const payload = {
      title: clean,
      date,
      startTime: allDay ? null : startTime,
      endTime: allDay || !endTime ? null : endTime,
      location: location.trim(),
      description,
      color,
    };
    const ok = event ? await events.update(event.id, payload) : (await events.create(payload)) !== null;
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Nama acara">
        <input
          autoFocus={!event}
          className="input"
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Rapat, janji temu, ulang tahun…"
        />
      </Field>

      <Field label="Tanggal">
        <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>

      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={allDay}
          onChange={(e) => setAllDay(e.target.checked)}
          className="size-5 rounded accent-[var(--accent)]"
        />
        Sepanjang hari
      </label>

      {!allDay && (
        <div className="grid grid-cols-2 gap-4">
          <Field label="Mulai">
            <input type="time" className="input" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </Field>
          <Field label="Selesai">
            <input type="time" className="input" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </Field>
        </div>
      )}

      <Field label="Lokasi">
        <input
          className="input"
          value={location}
          maxLength={200}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Opsional"
        />
      </Field>

      <Field label="Catatan">
        <textarea
          className="input min-h-20 resize-y"
          value={description}
          maxLength={2000}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Agenda, tautan rapat, hal yang perlu dibawa"
        />
      </Field>

      <div>
        <span className="label">Warna</span>
        <ColorPicker value={color} onChange={setColor} />
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {event ? (
          <DeleteButton
            onDelete={() => {
              void events.remove(event.id);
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
            {saving ? "Menyimpan…" : event ? "Simpan" : "Tambah acara"}
          </Button>
        </div>
      </div>
    </form>
  );
}
