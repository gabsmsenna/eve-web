import {
  BookOpen,
  CalendarDays,
  GraduationCap,
  House,
  ListChecks,
  Menu,
  Monitor,
  Moon,
  Settings,
  Sun,
} from "lucide-react";
import { ThemeProvider, useTheme } from "next-themes";
import { type ReactNode, useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { EveAgentWidget } from "@/components/eve-agent-widget";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { loadDashboard, useDashboard } from "@/lib/dashboard-store";

const navigation = [
  { href: "/", label: "Hoje", icon: House },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/estudos", label: "Estudos", icon: GraduationCap },
  { href: "/leitura", label: "Leitura", icon: BookOpen },
  { href: "/habitos", label: "Hábitos", icon: ListChecks },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
];

function Brand() {
  return (
    <Link
      to="/"
      className="inline-flex w-fit items-center gap-3 font-semibold tracking-tight"
    >
      <span className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-muted">
        <img
          src="/eve.png"
          width={48}
          height={79}
          className="absolute top-px -left-px h-auto w-12 max-w-none"
          alt=""
        />
      </span>
      <span className="text-xl">Eve</span>
    </Link>
  );
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();

  return (
    <nav aria-label="Navegação principal" className="grid gap-1">
      {navigation.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/"
            ? pathname === href
            : pathname === href || pathname.startsWith(href + "/");
        return (
          <Link
            key={href}
            to={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
          >
            <Icon className="size-[18px]" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function ThemeOptions() {
  const { theme, setTheme } = useTheme();

  return (
    <fieldset
      aria-label="Tema"
      className="grid grid-cols-3 rounded-lg border bg-background p-1"
    >
      {[
        { id: "light", label: "Tema claro", icon: Sun },
        { id: "dark", label: "Tema escuro", icon: Moon },
        { id: "system", label: "Tema do sistema", icon: Monitor },
      ].map(({ id, label, icon: Icon }) => (
        <Button
          key={id}
          variant="ghost"
          size="icon"
          aria-label={label}
          title={label}
          aria-pressed={theme === id}
          onClick={() => setTheme(id)}
          className="min-h-10 w-full aria-pressed:bg-accent aria-pressed:text-accent-foreground"
        >
          <Icon aria-hidden="true" />
        </Button>
      ))}
    </fieldset>
  );
}

function MobileNavigation() {
  const [open, setOpen] = useState(false);

  return (
    <header className="flex items-center justify-between border-b bg-card px-5 py-3 md:hidden">
      <Brand />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            aria-label="Abrir menu"
            className="size-11"
          >
            <Menu aria-hidden="true" />
          </Button>
        </SheetTrigger>
        <SheetContent className="flex flex-col gap-6 bg-card px-5 pb-6 pt-8">
          <SheetTitle>Eve</SheetTitle>
          <Navigation onNavigate={() => setOpen(false)} />
          <div className="mt-auto">
            <ThemeOptions />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { status } = useDashboard();
  useEffect(() => {
    void loadDashboard();
    const refresh = () => {
      void loadDashboard();
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:p-3"
      >
        Ir para o conteúdo
      </a>
      <div className="min-h-screen md:grid md:grid-cols-[13.5rem_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-screen flex-col border-r bg-card px-5 pb-5 pt-7 md:flex">
          <div className="mb-10 px-2">
            <Brand />
          </div>
          <Navigation />
          <div className="mt-auto">
            <ThemeOptions />
          </div>
        </aside>
        <div className="min-w-0">
          <MobileNavigation />
          <main
            id="conteudo"
            tabIndex={-1}
            className="mx-auto max-w-[82rem] px-5 py-7 sm:px-8 md:py-10 lg:px-12"
          >
            {status === "loading" && (
              <p className="mb-4 text-sm text-muted-foreground">
                Carregando dados do Eve…
              </p>
            )}
            {status === "error" && (
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <p role="alert" className="text-sm text-destructive">
                  Não foi possível carregar os dados do Eve.
                </p>
                <Button variant="outline" onClick={loadDashboard}>
                  Tentar novamente
                </Button>
              </div>
            )}
            {children}
          </main>
        </div>
      </div>
      <EveAgentWidget />
    </ThemeProvider>
  );
}
