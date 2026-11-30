import {
  requestData,
  useDashboard,
  writeDashboard,
} from "@/lib/dashboard-store";
import { todayInEve } from "@/lib/dates";
import { habitSchema } from "@/lib/habits";

export function useHabits() {
  return useDashboard().habits;
}

export async function addHabit(
  id: string,
  name: string,
  weeklyGoal: number,
  startDate: string,
) {
  const habit = habitSchema.parse({
    id,
    name,
    weeklyGoal,
    startDate,
    completedDates: [],
  });
  await writeDashboard(
    "habits",
    async () => {
      const response = await requestData("/habits", "POST", habit);
      return habitSchema.parse(await response.json());
    },
    id,
  );
}

export async function setHabitCompletion(
  id: string,
  day: string,
  completed: boolean,
) {
  if (day > todayInEve()) return;
  await writeDashboard(
    "habits",
    async () => {
      const response = await requestData(
        `/habits/${encodeURIComponent(id)}/completion`,
        "PATCH",
        { day, completed },
      );
      return habitSchema.parse(await response.json());
    },
    id,
  );
}
