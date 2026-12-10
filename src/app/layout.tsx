import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Avaliação de Desempenho",
  description: "Sistema dinâmico de avaliação de desempenho de colaboradores",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="bg-slate-50 min-h-screen flex flex-col text-slate-800 antialiased">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
          <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-3 group">
              {/* Logo da Clínica */}
              <img
                src="/logo.png"
                alt="Logo da Clínica"
                className="h-9 w-auto max-w-[130px] object-contain"
              />
              <span className="font-semibold text-slate-800 text-lg tracking-tight group-hover:text-primary-600 transition-colors hidden sm:inline">
                Avaliação de Desempenho
              </span>
            </Link>

            <nav className="flex items-center gap-2 sm:gap-4">
              <Link
                href="/"
                className="px-3 py-2 rounded-md text-sm font-medium text-slate-700 hover:text-primary-600 hover:bg-primary-50 transition-colors"
              >
                Nova Avaliação
              </Link>
              <Link
                href="/admin/perguntas"
                className="px-3 py-2 rounded-md text-sm font-medium text-slate-700 hover:text-primary-600 hover:bg-primary-50 transition-colors"
              >
                Gerenciar Perguntas
              </Link>
              <Link
                href="/admin/avaliacoes"
                className="px-3 py-2 rounded-md text-sm font-medium text-slate-700 hover:text-primary-600 hover:bg-primary-50 transition-colors"
              >
                Histórico
              </Link>
              <Link
                href="/admin/dashboard"
                className="px-3 py-2 rounded-md text-sm font-medium text-slate-700 hover:text-primary-600 hover:bg-primary-50 transition-colors"
              >
                Dashboard
              </Link>
            </nav>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
          {children}
        </main>

        <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Sistema de Avaliação de Desempenho - Hospedado na Vercel com Supabase</p>
        </footer>
      </body>
    </html>
  );
}
