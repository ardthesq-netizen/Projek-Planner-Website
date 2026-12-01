import { useSyncExternalStore } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const todayYmd = () => ymd(new Date());

export const addDays = (s: string, n: number) => {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

export const addMonths = (s: string, n: number) => {
  const d = parseYmd(s);
  return ymd(new Date(d.getFullYear(), d.getMonth() + n, 1));
};

/** Selisih hari a − b (positif bila a setelah b). */
export const diffDays = (a: string, b: string) =>
  Math.round((parseYmd(a).getTime() - parseYmd(b).getTime()) / 86_400_000);

export const weekdayOf = (s: string) => parseYmd(s).getDay();

/** Senin sebagai awal minggu. */
export const weekStart = (s: string) => addDays(s, -((weekdayOf(s) + 6) % 7));

export const weekDates = (s: string) => {
  const start = weekStart(s);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};

/** 42 tanggal (6 minggu) yang menutupi bulan dari tanggal yang diberikan. */
export const monthGrid = (s: string) => {
  const first = `${s.slice(0, 8)}01`;
  const start = weekStart(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};

export const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
export const DAY_LONG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
/** Urutan tampilan: Senin lebih dulu. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const fmt = (opts: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("id-ID", opts);
  return (s: string) => f.format(parseYmd(s));
};

export const fmtLong = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const fmtMedium = fmt({ weekday: "long", day: "numeric", month: "long" });
export const fmtShort = fmt({ day: "numeric", month: "short" });
export const fmtMonth = fmt({ month: "long", year: "numeric" });
export const fmtMonthOnly = fmt({ month: "long" });

export function relativeDay(s: string, today: string) {
  const n = diffDays(s, today);
  if (n === 0) return "Hari ini";
  if (n === 1) return "Besok";
  if (n === -1) return "Kemarin";
  if (n > 1 && n < 7) return DAY_LONG[weekdayOf(s)];
  if (n < -1 && n > -30) return `${-n} hari lalu`;
  return fmtShort(s);
}

export const fmtTime = (t: string | null) => (t ? t.replace(":", ".") : "");

export const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export function fmtDuration(minutes: number) {
  if (minutes < 60) return `${minutes} mnt`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} jam` : `${h} j ${m} m`;
}

export const fmtRupiah = (n: number) => `Rp${new Intl.NumberFormat("id-ID").format(Math.round(n))}`;

export function fmtRupiahShort(n: number) {
  const abs = Math.abs(n);
  const one = (v: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(v);
  if (abs >= 1_000_000_000) return `Rp${one(n / 1_000_000_000)} M`;
  if (abs >= 1_000_000) return `Rp${one(n / 1_000_000)} jt`;
  if (abs >= 1_000) return `Rp${one(n / 1_000)} rb`;
  return `Rp${n}`;
}

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "baru saja";
  if (min < 60) return `${min} menit lalu`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} jam lalu`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day} hari lalu`;
  return fmtShort(ymd(new Date(iso)));
}

// "Hari ini" versi peramban, ikut berganti saat lewat tengah malam.
const subscribeDay = (cb: () => void) => {
  const timer = window.setInterval(cb, 30_000);
  window.addEventListener("focus", cb);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", cb);
  };
};

export function useToday() {
  return useSyncExternalStore(subscribeDay, todayYmd, () => "2000-01-01");
}
