import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Eve", template: "%s · Eve" },
  description: "Seu painel pessoal de agenda, estudos e leituras.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={GeistSans.variable}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
