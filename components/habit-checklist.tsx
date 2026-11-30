import { useState } from "react";
import { parseDate, weekOf } from "@/lib/dates";
import { type Habit, habitWeek } from "@/lib/habits";
import { setHabitCompletion } from "@/lib/use-habits";

export function HabitChecklist({
  habits,
  day,
}: {
  habits: Habit[];
  day: string;
}) {
  const [error, setError] = useState(false);
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const date = parseDate(day);
  const week = date ? weekOf(date) : [];
  const completed = habits.filter((habit) =>
    habit.completedDates.includes(day),
  ).length;

  return (
    <>
      <p role="status" className="text-sm text-muted-foreground">
        {completed} de {habits.length} realizados neste dia
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Não foi possível salvar a marcação. Tente novamente.
        </p>
      )}
      <ul className="mt-3 divide-y border-t">
        {habits.map((habit) => {
          const progress = habitWeek(habit, week);
          return (
            <li key={habit.id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-sm py-3 hover:text-accent-foreground focus-within:text-accent-foreground">
                <input
                  type="checkbox"
                  aria-label={habit.name}
                  checked={
                    pending[habit.id] ?? habit.completedDates.includes(day)
                  }
                  className="size-5 shrink-0 cursor-pointer accent-primary"
                  disabled={pending[habit.id] !== undefined}
                  onChange={async (event) => {
                    const checked = event.currentTarget.checked;
                    setPending((changes) => ({
                      ...changes,
                      [habit.id]: checked,
                    }));
                    try {
                      await setHabitCompletion(habit.id, day, checked);
                      setError(false);
                    } catch {
                      setError(true);
                    } finally {
                      setPending((changes) => {
                        const remaining = { ...changes };
                        delete remaining[habit.id];
                        return remaining;
                      });
                    }
                  }}
                />
                <span className="min-w-0 flex-1 wrap-break-word text-sm font-medium">
                  {habit.name}
                </span>
                <span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground sm:text-sm">
                  {progress.completed}/{progress.goal} na semana
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </>
  );
}
