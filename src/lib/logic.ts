import { addDays, weekdayOf, ymd } from "./dates";
import type { Habit, HabitLog } from "./types";

export const MOODS = [
  { value: 1, emoji: "😞", label: "Berat" },
  { value: 2, emoji: "😕", label: "Kurang" },
  { value: 3, emoji: "😐", label: "Biasa" },
  { value: 4, emoji: "🙂", label: "Baik" },
  { value: 5, emoji: "😄", label: "Hebat" },
] as const;

export const moodOf = (value: number | null) => MOODS.find((m) => m.value === value) ?? null;

export const isScheduled = (habit: Habit, date: string) => habit.days.includes(weekdayOf(date));

/** Peta habitId → himpunan tanggal yang sudah dicentang. */
export function indexLogs(logs: HabitLog[]) {
  const map = new Map<number, Set<string>>();
  for (const log of logs) {
    let set = map.get(log.habitId);
    if (!set) map.set(log.habitId, (set = new Set()));
    set.add(log.date);
  }
  return map;
}

const NONE = new Set<string>();
export const doneSet = (index: Map<number, Set<string>>, habitId: number) => index.get(habitId) ?? NONE;

/**
 * Rangkaian hari berturut-turut sampai hari ini. Hari yang tidak dijadwalkan
 * tidak memutus rangkaian, dan hari ini belum dihitung gagal sebelum berakhir.
 */
export function currentStreak(habit: Habit, done: Set<string>, today: string) {
  let streak = 0;
  let date = today;
  for (let i = 0; i < 730; i++) {
    if (done.has(date)) streak++;
    else if (isScheduled(habit, date) && date !== today) break;
    date = addDays(date, -1);
  }
  return streak;
}

const startDate = (habit: Habit, done: Set<string>) => {
  let start = ymd(new Date(habit.createdAt));
  for (const d of done) if (d < start) start = d;
  return start;
};

export function bestStreak(habit: Habit, done: Set<string>, today: string) {
  let best = 0;
  let run = 0;
  for (let date = startDate(habit, done); date <= today; date = addDays(date, 1)) {
    if (done.has(date)) {
      run++;
      if (run > best) best = run;
    } else if (isScheduled(habit, date) && date !== today) {
      run = 0;
    }
  }
  return best;
}

/** Persentase hari terjadwal yang terpenuhi dalam `days` hari terakhir (sejak kebiasaan dimulai). */
export function completionRate(habit: Habit, done: Set<string>, today: string, days = 30) {
  const start = startDate(habit, done);
  let scheduled = 0;
  let hit = 0;
  for (let i = 0; i < days; i++) {
    const date = addDays(today, -i);
    if (date < start) break;
    if (!isScheduled(habit, date)) continue;
    if (date === today && !done.has(date)) continue;
    scheduled++;
    if (done.has(date)) hit++;
  }
  return scheduled === 0 ? null : hit / scheduled;
}
