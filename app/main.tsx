import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router";
import { AppShell } from "@/components/app-shell";
import "@fontsource-variable/geist";
import "./globals.css";
import AgendaPage from "./agenda/page";
import SettingsPage from "./configuracoes/page";
import StudiesPage from "./estudos/page";
import HabitsPage from "./habitos/page";
import ReadingPage from "./leitura/page";
import TodayPage from "./page";

const root = document.getElementById("root");
if (!root) throw new Error("Elemento #root não encontrado.");

createRoot(root).render(
  <BrowserRouter>
    <AppShell>
      <Routes>
        <Route path="/" element={<TodayPage />} />
        <Route path="/agenda" element={<AgendaPage />} />
        <Route path="/configuracoes" element={<SettingsPage />} />
        <Route path="/estudos" element={<StudiesPage />} />
        <Route path="/leitura" element={<ReadingPage />} />
        <Route path="/habitos" element={<HabitsPage />} />
        <Route
          path="*"
          element={
            <>
              <title>Página não encontrada · Eve</title>
              <h1 className="text-2xl font-semibold">Página não encontrada</h1>
              <Link to="/" className="text-accent-foreground underline">
                Voltar para Hoje
              </Link>
            </>
          }
        />
      </Routes>
    </AppShell>
  </BrowserRouter>,
);
