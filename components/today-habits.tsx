import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import { HabitChecklist } from "@/components/habit-checklist";
import { useHabits } from "@/lib/use-habits";

export function TodayHabits({ day }: { day: string }) {
  const habits = useHabits().filter((habit) => habit.startDate <= day);
  if (habits.length === 0) return null;

  return (
    <section
      aria-labelledby="today-habits-heading"
      className="rounded-xl border bg-card p-5 sm:p-6"
    >
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="today-habits-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Hábitos de hoje
        </h2>
        <Link
          to="/habitos"
          className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-accent-foreground hover:underline"
        >
          Ver hábitos <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      </div>
      <HabitChecklist key={day} habits={habits} day={day} />
    </section>
  );
}
