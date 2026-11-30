import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { dateKey, formatDate, parseDate } from "@/lib/dates";
import { type Habit, habitMonth, monthStart } from "@/lib/habits";

export default function HabitMonthChart({
  habits,
  month,
  onMonthChange,
  today,
  earliestMonth,
}: {
  habits: Habit[];
  month: Date;
  onMonthChange: (month: Date) => void;
  today: string;
  earliestMonth?: string;
}) {
  const data = habitMonth(habits, month, today);
  const previousMonth = monthStart(month, -1);
  const nextMonth = monthStart(month, 1);
  const lastDate = data[data.length - 1].date;
  const trackedByMonthEnd = habits.filter(
    (habit) => habit.startDate <= lastDate,
  ).length;
  const ticks = data
    .filter((_, index) => index === 0 || (index + 1) % 5 === 0)
    .map((point) => point.date);

  return (
    <section
      aria-labelledby="habit-month-title"
      className="rounded-xl border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="habit-month-title"
            className="text-lg font-semibold tracking-tight"
          >
            Desempenho mensal
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Quantos hábitos você realizou a cada dia.
          </p>
        </div>
        <fieldset
          aria-label="Navegação do mês"
          className="flex items-center gap-2"
        >
          <Button
            variant="outline"
            size="icon"
            aria-label="Mês anterior"
            disabled={
              earliestMonth !== undefined &&
              dateKey(previousMonth) < earliestMonth
            }
            onClick={() => onMonthChange(previousMonth)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <span
            className="min-w-32 text-center text-sm font-medium first-letter:uppercase sm:min-w-40"
            aria-live="polite"
          >
            {formatDate(month, { month: "long", year: "numeric" })}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Próximo mês"
            disabled={dateKey(nextMonth) > today}
            onClick={() => onMonthChange(nextMonth)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </fieldset>
      </div>
      <div className="mt-5 border-t pt-4">
        {data.some((point) => point.completed !== null) ? (
          <>
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              Hábitos realizados
            </p>
            <LineChart
              aria-label="Hábitos realizados por dia"
              data={data}
              responsive
              className="h-56 w-full text-xs sm:h-64"
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="date"
                ticks={ticks}
                tickFormatter={(date: string) => String(Number(date.slice(-2)))}
                stroke="var(--border)"
                tick={{ fill: "var(--muted-foreground)" }}
                tickLine={false}
                tickMargin={8}
              />
              <YAxis
                width={28}
                domain={[0, trackedByMonthEnd]}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--muted-foreground)" }}
                tickMargin={8}
              />
              <Tooltip
                cursor={{ stroke: "var(--input)", strokeDasharray: "3 3" }}
                labelFormatter={(label) => {
                  const date = parseDate(String(label));
                  return date
                    ? formatDate(date, { day: "numeric", month: "long" })
                    : "";
                }}
                formatter={(value) =>
                  `${value} ${value === 1 ? "hábito realizado" : "hábitos realizados"}`
                }
                separator=""
                contentStyle={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                  borderRadius: "var(--radius)",
                  color: "var(--foreground)",
                }}
                itemStyle={{ color: "var(--foreground)" }}
              />
              <Line
                dataKey="completed"
                stroke="var(--accent-foreground)"
                strokeWidth={2}
                dot={{
                  r: 2.5,
                  fill: "var(--accent-foreground)",
                  strokeWidth: 0,
                }}
                activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </LineChart>
            <p className="text-center text-xs text-muted-foreground">
              Dia do mês
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nenhum hábito estava cadastrado neste mês.
          </p>
        )}
      </div>
    </section>
  );
}
