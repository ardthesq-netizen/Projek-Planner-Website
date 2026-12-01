"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { ResourceName } from "./types";

// ---------- Toast ----------

export type Toast = { id: number; kind: "error" | "success" | "info"; message: string };

let toasts: Toast[] = [];
const toastListeners = new Set<() => void>();
let toastSeq = 0;

function pushToast(kind: Toast["kind"], message: string) {
  const id = ++toastSeq;
  toasts = [...toasts.slice(-3), { id, kind, message }];
  toastListeners.forEach((l) => l());
  window.setTimeout(() => dismissToast(id), kind === "error" ? 6000 : 3200);
}

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  toastListeners.forEach((l) => l());
}

export const toast = {
  error: (m: string) => pushToast("error", m),
  success: (m: string) => pushToast("success", m),
  info: (m: string) => pushToast("info", m),
};

const NO_TOASTS: Toast[] = [];
export function useToasts() {
  return useSyncExternalStore(
    (cb) => {
      toastListeners.add(cb);
      return () => toastListeners.delete(cb);
    },
    () => toasts,
    () => NO_TOASTS,
  );
}

// ---------- Cache koleksi ----------

type Row = { id: number };

const cache = new Map<string, Row[]>();
const listeners = new Map<string, Set<() => void>>();
const inflight = new Map<string, Promise<void>>();
let tempId = -1;

function emit(resource: string) {
  listeners.get(resource)?.forEach((l) => l());
}

function setRows(resource: string, rows: Row[]) {
  cache.set(resource, rows);
  emit(resource);
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      cache: "no-store",
      ...init,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new Error("Tidak bisa terhubung ke server. Periksa koneksi lalu coba lagi.");
  }
  if (!res.ok) {
    let message = "Terjadi kesalahan pada server.";
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // badan respons bukan JSON; pakai pesan bawaan
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export function refresh(resource: ResourceName): Promise<void> {
  const existing = inflight.get(resource);
  if (existing) return existing;
  const p = request<Row[]>(`/api/${resource}`)
    .then((rows) => setRows(resource, rows))
    .finally(() => inflight.delete(resource));
  inflight.set(resource, p);
  return p;
}

const ALL: ResourceName[] = [
  "projects",
  "tasks",
  "events",
  "habits",
  "habit-logs",
  "notes",
  "goals",
  "focus-sessions",
  "journal",
  "transactions",
];

/** Memuat ulang semua koleksi yang sedang dipakai (setelah contoh data / reset). */
export async function refreshAll() {
  await Promise.all(ALL.filter((r) => cache.has(r) || listeners.get(r)?.size).map((r) => refresh(r).catch(() => {})));
}

export async function systemAction(action: "seed" | "reset", body: unknown = {}) {
  await request(`/api/system/${action}`, { method: "POST", body: JSON.stringify(body) });
  await refreshAll();
}

export async function createRow<T extends Row>(resource: ResourceName, input: Partial<T>): Promise<T | null> {
  try {
    const row = await request<T>(`/api/${resource}`, { method: "POST", body: JSON.stringify(input) });
    const rows = cache.get(resource) ?? [];
    setRows(resource, rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row]);
    return row;
  } catch (err) {
    toast.error((err as Error).message);
    return null;
  }
}

const EMPTY: never[] = [];

export function useCollection<T extends Row>(resource: ResourceName) {
  const subscribe = useCallback(
    (cb: () => void) => {
      let set = listeners.get(resource);
      if (!set) listeners.set(resource, (set = new Set()));
      set.add(cb);
      return () => {
        set.delete(cb);
      };
    },
    [resource],
  );
  const rows = useSyncExternalStore(
    subscribe,
    () => cache.get(resource) as T[] | undefined,
    () => undefined,
  );
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    setError(null);
    return refresh(resource).catch((err: Error) => setError(err.message));
  }, [resource]);

  useEffect(() => {
    refresh(resource).catch((err: Error) => setError(err.message));
  }, [resource]);

  const actions = useMemo(
    () => ({
      create: (input: Partial<T>) => createRow<T>(resource, input),

      /** Tampil seketika dengan id sementara, lalu diganti baris dari server. */
      createOptimistic: async (input: Partial<T>): Promise<T | null> => {
        const temp = { ...input, id: tempId-- } as T;
        setRows(resource, [...(cache.get(resource) ?? []), temp]);
        try {
          const row = await request<T>(`/api/${resource}`, { method: "POST", body: JSON.stringify(input) });
          const current = (cache.get(resource) ?? []).filter((r) => r.id !== temp.id && r.id !== row.id);
          setRows(resource, [...current, row]);
          return row;
        } catch (err) {
          setRows(resource, (cache.get(resource) ?? []).filter((r) => r.id !== temp.id));
          toast.error((err as Error).message);
          return null;
        }
      },

      update: async (id: number, patch: Partial<T>): Promise<boolean> => {
        const before = cache.get(resource) ?? [];
        const previous = before.find((r) => r.id === id);
        if (!previous) return false;
        setRows(resource, before.map((r) => (r.id === id ? { ...r, ...patch } : r)));
        try {
          const row = await request<T>(`/api/${resource}/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
          setRows(resource, (cache.get(resource) ?? []).map((r) => (r.id === id ? row : r)));
          return true;
        } catch (err) {
          setRows(resource, (cache.get(resource) ?? []).map((r) => (r.id === id ? previous : r)));
          toast.error((err as Error).message);
          return false;
        }
      },

      remove: async (id: number): Promise<boolean> => {
        const before = cache.get(resource) ?? [];
        const previous = before.find((r) => r.id === id);
        if (!previous) return false;
        setRows(resource, before.filter((r) => r.id !== id));
        try {
          await request(`/api/${resource}/${id}`, { method: "DELETE" });
          return true;
        } catch (err) {
          setRows(resource, [...(cache.get(resource) ?? []), previous].sort((a, b) => a.id - b.id));
          toast.error((err as Error).message);
          return false;
        }
      },
    }),
    [resource],
  );

  return { data: rows ?? (EMPTY as T[]), loading: rows === undefined && !error, error, reload, ...actions };
}

// ---------- Preferensi (tersimpan di peramban) ----------

export type Prefs = {
  name: string;
  focusMin: number;
  shortMin: number;
  longMin: number;
  sound: boolean;
  welcomeDismissed: boolean;
};

const DEFAULT_PREFS: Prefs = { name: "", focusMin: 25, shortMin: 5, longMin: 15, sound: true, welcomeDismissed: false };
const PREFS_KEY = "teratur:prefs";
let prefs: Prefs | null = null;
const prefListeners = new Set<() => void>();

function readPrefs(): Prefs {
  if (prefs) return prefs;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    prefs = raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) } : DEFAULT_PREFS;
  } catch {
    prefs = DEFAULT_PREFS;
  }
  return prefs;
}

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...readPrefs(), ...patch };
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // penyimpanan penuh atau diblokir: preferensi tetap berlaku untuk sesi ini
  }
  prefListeners.forEach((l) => l());
}

export function usePrefs() {
  return useSyncExternalStore(
    (cb) => {
      prefListeners.add(cb);
      return () => prefListeners.delete(cb);
    },
    readPrefs,
    () => DEFAULT_PREFS,
  );
}

export function useMounted() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
