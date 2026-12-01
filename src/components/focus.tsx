"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ymd } from "@/lib/dates";
import { createRow, toast, usePrefs } from "@/lib/store";
import type { FocusSession } from "@/lib/types";

export type Mode = "focus" | "short" | "long";

export const MODE_LABEL: Record<Mode, string> = {
  focus: "Fokus",
  short: "Istirahat",
  long: "Istirahat panjang",
};

type Saved = {
  mode: Mode;
  running: boolean;
  endAt: number | null;
  /** Sisa waktu saat dijeda; null berarti sesi belum dimulai. */
  paused: number | null;
  /** Durasi sesi yang sedang berjalan; null berarti ikut pengaturan. */
  total: number | null;
  cycle: number;
  taskId: number | null;
  label: string;
};

const INITIAL: Saved = {
  mode: "focus",
  running: false,
  endAt: null,
  paused: null,
  total: null,
  cycle: 0,
  taskId: null,
  label: "",
};

type FocusContext = Saved & {
  remaining: number;
  totalMs: number;
  /** Sesi sedang berjalan atau dijeda di tengah jalan. */
  active: boolean;
  start: () => void;
  pause: () => void;
  reset: () => void;
  switchMode: (mode: Mode) => void;
  finishEarly: () => void;
  setTarget: (taskId: number | null, label: string) => void;
};

const Ctx = createContext<FocusContext | null>(null);
const KEY = "teratur:timer";

export const fmtClock = (ms: number) => {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

function chime() {
  try {
    const ctx = new window.AudioContext();
    [783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.22;
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.22, at + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.7);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.75);
    });
    window.setTimeout(() => void ctx.close(), 2000);
  } catch {
    // peramban tanpa Web Audio: lewati bunyi
  }
}

export function FocusProvider({ children }: { children: ReactNode }) {
  const prefs = usePrefs();
  const [s, setS] = useState<Saved>(INITIAL);
  const [now, setNow] = useState(0);
  const ref = useRef(s);
  const hydrated = useRef(false);
  const soundRef = useRef(prefs.sound);
  const titleRef = useRef<{ base: string; mine: string } | null>(null);

  const durOf = useCallback(
    (m: Mode) => (m === "focus" ? prefs.focusMin : m === "short" ? prefs.shortMin : prefs.longMin) * 60_000,
    [prefs.focusMin, prefs.shortMin, prefs.longMin],
  );

  useEffect(() => {
    ref.current = s;
    soundRef.current = prefs.sound;
    if (!hydrated.current) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      // abaikan: timer tetap jalan tanpa disimpan
    }
  }, [s, prefs.sound]);

  // Pulihkan timer setelah halaman dimuat ulang.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const saved = { ...INITIAL, ...(JSON.parse(raw) as Partial<Saved>) };
        ref.current = saved;
        setS(saved);
      }
    } catch {
      // data rusak: mulai dari awal
    }
    setNow(Date.now());
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!s.running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [s.running]);

  const totalMs = s.total ?? durOf(s.mode);
  const remaining = s.running && s.endAt ? Math.max(0, Math.min(totalMs, s.endAt - now)) : (s.paused ?? totalMs);

  const finish = useCallback((minutes: number | null, endedAt: number) => {
    const cur = ref.current;
    let next: Saved;
    if (cur.mode === "focus") {
      if (minutes && minutes >= 1) {
        void createRow<FocusSession>("focus-sessions", {
          minutes,
          date: ymd(new Date(endedAt)),
          label: cur.label,
          taskId: cur.taskId,
        });
      }
      const cycle = cur.cycle + 1;
      next = { ...cur, mode: cycle % 4 === 0 ? "long" : "short", running: false, endAt: null, paused: null, total: null, cycle };
      toast.success(minutes ? `Sesi fokus ${minutes} menit tercatat. Waktunya istirahat.` : "Sesi fokus dilewati.");
    } else {
      next = { ...cur, mode: "focus", running: false, endAt: null, paused: null, total: null };
      toast.info("Istirahat selesai. Siap fokus lagi?");
    }
    ref.current = next;
    setS(next);
    if (soundRef.current) chime();
  }, []);

  useEffect(() => {
    if (s.running && s.endAt && now >= s.endAt && ref.current.running) {
      finish(Math.max(1, Math.round(totalMs / 60_000)), s.endAt);
    }
  }, [now, s.running, s.endAt, totalMs, finish]);

  // Tampilkan hitung mundur di judul tab selama timer berjalan.
  const clock = fmtClock(remaining);
  useEffect(() => {
    if (s.running) {
      const mine = `${clock} · ${MODE_LABEL[s.mode]}`;
      const current = document.title;
      const base = titleRef.current && current === titleRef.current.mine ? titleRef.current.base : current;
      titleRef.current = { base, mine };
      document.title = mine;
    } else if (titleRef.current) {
      if (document.title === titleRef.current.mine) document.title = titleRef.current.base;
      titleRef.current = null;
    }
  }, [s.running, s.mode, clock]);

  const api = useMemo(() => {
    const update = (next: Saved) => {
      ref.current = next;
      setS(next);
    };
    return {
      start: () => {
        const cur = ref.current;
        if (cur.running) return;
        const total = cur.total ?? durOf(cur.mode);
        const left = cur.paused ?? total;
        setNow(Date.now());
        update({ ...cur, running: true, endAt: Date.now() + left, paused: null, total });
      },
      pause: () => {
        const cur = ref.current;
        if (!cur.running || !cur.endAt) return;
        update({ ...cur, running: false, paused: Math.max(0, cur.endAt - Date.now()), endAt: null });
      },
      reset: () => update({ ...ref.current, running: false, endAt: null, paused: null, total: null }),
      switchMode: (mode: Mode) => update({ ...ref.current, mode, running: false, endAt: null, paused: null, total: null }),
      finishEarly: () => {
        const cur = ref.current;
        const total = cur.total ?? durOf(cur.mode);
        const left = cur.running && cur.endAt ? Math.max(0, cur.endAt - Date.now()) : (cur.paused ?? total);
        if (cur.mode !== "focus") return finish(null, Date.now());
        const minutes = Math.floor((total - left) / 60_000);
        if (minutes < 1) {
          toast.info("Belum genap satu menit, jadi sesi tidak dicatat.");
          return update({ ...cur, running: false, endAt: null, paused: null, total: null });
        }
        finish(minutes, Date.now());
      },
      setTarget: (taskId: number | null, label: string) => update({ ...ref.current, taskId, label }),
    };
  }, [durOf, finish]);

  const value = useMemo<FocusContext>(
    () => ({ ...s, ...api, remaining, totalMs, active: s.running || s.paused !== null }),
    [s, api, remaining, totalMs],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFocus() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useFocus harus dipakai di dalam FocusProvider");
  return ctx;
}
