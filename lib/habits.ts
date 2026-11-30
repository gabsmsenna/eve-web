import { z } from "zod";
import { dateKey, parseDate, shiftDay } from "./dates";

export const habitDate = z
  .string()
  .refine((value) => parseDate(value) !== null);

export const habitSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(80),
  weeklyGoal: z.number().int().min(1).max(7),
  startDate: habitDate,
  completedDates: habitDate.array(),
});

export type Habit = z.infer<typeof habitSchema>;

export function habitWeek(habit: Habit, week: Date[]) {
  const dates = week.map(dateKey).filter((day) => day >= habit.startDate);
  const completed = dates.filter((day) =>
    habit.completedDates.includes(day),
  ).length;
  const goal = Math.ceil((habit.weeklyGoal * dates.length) / 7);
  return { completed, goal };
}

export function monthStart(date: Date, offset = 0) {
  const first = new Date(date);
  first.setUTCDate(1);
  first.setUTCMonth(first.getUTCMonth() + offset);
  return first;
}

export function habitMonth(habits: Habit[], month: Date, today: string) {
  const first = monthStart(month);
  const daysInMonth = shiftDay(monthStart(month, 1), -1).getUTCDate();
  const trackedHabits = habits.map((habit) => ({
    startDate: habit.startDate,
    completedDates: new Set(habit.completedDates),
  }));

  return Array.from({ length: daysInMonth }, (_, index) => {
    const date = dateKey(shiftDay(first, index));
    const available = trackedHabits.filter((habit) => habit.startDate <= date);
    const completed =
      date <= today && available.length > 0
        ? available.filter((habit) => habit.completedDates.has(date)).length
        : null;
    return { date, completed };
  });
}
