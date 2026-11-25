import { useSyncExternalStore } from "react";
import { habitSchema, type Habit } from "@/lib/habits";
import { todayInEve } from "@/lib/dates";

const KEY = "eve:habits:v1";
const UPDATE = "eve:habits:update";
const EMPTY: Habit[] = [];
const habitsSchema = habitSchema.array();
let lastRaw: string | null | undefined;
let lastHabits = EMPTY;

function readHabits() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw !== lastRaw) {
      const parsed = habitsSchema.safeParse(raw ? JSON.parse(raw) : []);
      lastHabits = parsed.success ? parsed.data : EMPTY;
      lastRaw = raw;
    }
    return lastHabits;
  } catch {
    return EMPTY;
  }
}

function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(UPDATE, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(UPDATE, callback);
  };
}

export function useHabits() {
  return useSyncExternalStore(subscribe, readHabits, () => EMPTY);
}

function updateHabits(update: (habits: Habit[]) => Habit[]) {
  const raw = window.localStorage.getItem(KEY);
  const habits = habitsSchema.parse(raw ? JSON.parse(raw) : []);
  window.localStorage.setItem(KEY, JSON.stringify(update(habits)));
  window.dispatchEvent(new Event(UPDATE));
}

export function addHabit(name: string, weeklyGoal: number, startDate: string) {
  const habit = habitSchema.parse({
    id: crypto.randomUUID(),
    name,
    weeklyGoal,
    startDate,
    completedDates: [],
  });
  updateHabits(habits => [...habits, habit]);
}

export function setHabitCompletion(id: string, day: string, completed: boolean) {
  if (day > todayInEve()) return;
  updateHabits(habits => habits.map(habit => {
    if (habit.id !== id || day < habit.startDate) return habit;
    const completedDates = habit.completedDates.filter(date => date !== day);
    if (completed) completedDates.push(day);
    return { ...habit, completedDates };
  }));
}
