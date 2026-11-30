import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { type FormEvent, lazy, Suspense, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { HabitChecklist } from "@/components/habit-checklist";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WeekStrip } from "@/components/week-strip";
import {
  dateKey,
  formatDate,
  parseDate,
  shiftDay,
  todayInEve,
  weekOf,
} from "@/lib/dates";
import { monthStart } from "@/lib/habits";
import { addHabit, useHabits } from "@/lib/use-habits";

const monthFormat = { month: "long", year: "numeric" } as const;
const dayHref = (day: string) => `/habitos?data=${day}`;
const HabitMonthChart = lazy(() => import("@/components/habit-month-chart"));
const HabitChartDemo = lazy(() => import("./habit-chart-demo"));

function HabitForm({
  onSave,
  onCancel,
}: {
  onSave: () => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [id] = useState(() => crypto.randomUUID());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name") ?? "").trim();
    if (!name) {
      setError("Informe o nome do hábito.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await addHabit(id, name, Number(fields.get("goal")), todayInEve());
      onSave();
    } catch {
      setError("Não foi possível salvar o hábito. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      id="novo-habito"
      aria-labelledby="habit-form-title"
      onSubmit={submit}
      className="rounded-xl border bg-card p-5 sm:p-6"
    >
      <h2 id="habit-form-title" className="text-lg font-semibold">
        Novo hábito
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <div className="grid gap-2">
          <Label htmlFor="habit-name">Nome do hábito</Label>
          <Input
            id="habit-name"
            name="name"
            maxLength={80}
            placeholder="Ex.: Musculação"
            required
            autoFocus
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="habit-goal">Dias por semana</Label>
          <Input
            id="habit-goal"
            name="goal"
            type="number"
            min={1}
            max={7}
            defaultValue={3}
            required
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>
          Salvar hábito
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={saving}
          onClick={onCancel}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}

export default function HabitsPage() {
  const [searchParams] = useSearchParams();
  if (searchParams.get("demo") === "1") {
    return (
      <Suspense
        fallback={
          <p role="status" className="text-sm text-muted-foreground">
            Carregando gráfico mensal…
          </p>
        }
      >
        <HabitChartDemo />
      </Suspense>
    );
  }
  return <HabitTracker requestedDay={searchParams.get("data")} />;
}

function HabitTracker({ requestedDay }: { requestedDay: string | null }) {
  const navigate = useNavigate();
  const today = todayInEve();
  const todayDate = parseDate(today);
  if (!todayDate) throw new Error("A data atual da Eve é inválida.");
  const selected =
    requestedDay && requestedDay <= today
      ? (parseDate(requestedDay) ?? todayDate)
      : todayDate;
  const day = dateKey(selected);
  const [month, setMonth] = useState(() => monthStart(selected));
  const [formOpen, setFormOpen] = useState(false);
  const habits = useHabits();
  const dailyHabits = habits.filter((habit) => habit.startDate <= day);
  const nextWeek = weekOf(shiftDay(selected, 7))[0];
  const futureWeek = dateKey(nextWeek) > today;

  return (
    <div className="space-y-6">
      <title>Hábitos · Eve</title>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[2rem] font-semibold tracking-tight">Hábitos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Registre o que fez e acompanhe suas metas semanais.
          </p>
        </div>
        <Button
          variant={formOpen ? "outline" : "default"}
          onClick={() => setFormOpen(!formOpen)}
          aria-expanded={formOpen}
          aria-controls={formOpen ? "novo-habito" : undefined}
        >
          {formOpen ? <X aria-hidden /> : <Plus aria-hidden />}
          {formOpen ? "Fechar cadastro" : "Adicionar hábito"}
        </Button>
      </header>

      {formOpen && (
        <HabitForm
          onCancel={() => setFormOpen(false)}
          onSave={() => {
            setFormOpen(false);
            setMonth(monthStart(todayDate));
            navigate("/habitos");
          }}
        />
      )}

      <section
        aria-labelledby="habit-day-title"
        className="rounded-xl border bg-card p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold first-letter:uppercase">
            {formatDate(selected, monthFormat)}
          </p>
          <fieldset
            aria-label="Navegação da semana"
            className="flex items-center gap-1"
          >
            <Button variant="outline" size="icon" asChild>
              <Link
                to={dayHref(dateKey(shiftDay(selected, -7)))}
                aria-label="Semana anterior"
              >
                <ChevronLeft aria-hidden />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/habitos">Hoje</Link>
            </Button>
            <Button
              variant="outline"
              size="icon"
              asChild={!futureWeek}
              disabled={futureWeek}
              aria-label="Próxima semana"
            >
              {futureWeek ? (
                <ChevronRight aria-hidden />
              ) : (
                <Link
                  to={dayHref(
                    clampToToday(dateKey(shiftDay(selected, 7)), today),
                  )}
                >
                  <ChevronRight aria-hidden />
                </Link>
              )}
            </Button>
          </fieldset>
        </div>
        <div className="mt-4">
          <WeekStrip
            selected={selected}
            today={today}
            hrefForDay={(value) => (value <= today ? dayHref(value) : null)}
          />
        </div>
        <div className="mt-4 border-t pt-4">
          <h2
            id="habit-day-title"
            className="mb-1 text-lg font-semibold tracking-tight first-letter:uppercase"
          >
            {formatDate(selected, {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </h2>
          {dailyHabits.length > 0 ? (
            <HabitChecklist key={day} habits={dailyHabits} day={day} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {habits.length === 0
                ? "Adicione seu primeiro hábito para começar a registrar."
                : "Nenhum hábito estava cadastrado neste dia."}
            </p>
          )}
        </div>
      </section>

      {habits.length > 0 && (
        <Suspense
          fallback={
            <p role="status" className="text-sm text-muted-foreground">
              Carregando gráfico mensal…
            </p>
          }
        >
          <HabitMonthChart
            habits={habits}
            month={month}
            onMonthChange={setMonth}
            today={today}
          />
        </Suspense>
      )}
      <Link
        to="/habitos?demo=1"
        className="inline-flex rounded-sm text-sm font-medium text-accent-foreground hover:underline"
      >
        Ver exemplo do gráfico
      </Link>
    </div>
  );
}

function clampToToday(day: string, today: string) {
  return day > today ? today : day;
}
