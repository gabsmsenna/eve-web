import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import HabitMonthChart from "@/components/habit-month-chart";
import { Button } from "@/components/ui/button";
import { dateKey, parseDate, shiftDay, todayInEve } from "@/lib/dates";
import { type Habit, monthStart } from "@/lib/habits";

const sampleHabits = [
  { name: "Musculação", weeklyGoal: 3, weekdays: [1, 3, 6], skipEvery: 8 },
  { name: "Corrida", weeklyGoal: 3, weekdays: [2, 4, 6], skipEvery: 9 },
  {
    name: "Leitura",
    weeklyGoal: 7,
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    skipEvery: 5,
  },
  { name: "Alongamento", weeklyGoal: 4, weekdays: [0, 1, 3, 6], skipEvery: 7 },
];

function createDemo(today: Date) {
  const end = shiftDay(monthStart(today), -1);
  const start = monthStart(today, -2);
  const habits: Habit[] = sampleHabits.map(
    ({ name, weeklyGoal, weekdays, skipEvery }, index) => {
      const completedDates: string[] = [];
      for (let day = start; day <= end; day = shiftDay(day, 1)) {
        const dayOfMonth = day.getUTCDate();
        if (
          weekdays.includes(day.getUTCDay()) &&
          (dayOfMonth + index) % skipEvery !== 0
        ) {
          completedDates.push(dateKey(day));
        }
      }
      return {
        id: `demo-${index}`,
        name,
        weeklyGoal,
        startDate: dateKey(start),
        completedDates,
      };
    },
  );

  return { habits, start, end };
}

export default function HabitChartDemo() {
  const [{ habits, start, end }] = useState(() => {
    const today = parseDate(todayInEve());
    if (!today) throw new Error("A data atual da Eve é inválida.");
    return createDemo(today);
  });
  const [month, setMonth] = useState(() => monthStart(end));

  return (
    <div className="space-y-6">
      <title>Exemplo do gráfico de hábitos · Eve</title>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[2rem] font-semibold tracking-tight">
            Exemplo do gráfico de hábitos
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Dois meses de registros fictícios de musculação, corrida, leitura e
            alongamento.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/habitos">
            <ArrowLeft aria-hidden /> Voltar aos meus hábitos
          </Link>
        </Button>
      </header>
      <HabitMonthChart
        habits={habits}
        month={month}
        onMonthChange={setMonth}
        today={dateKey(end)}
        earliestMonth={dateKey(start)}
      />
    </div>
  );
}
