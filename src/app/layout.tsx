import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hotel Aurora · Reserva direta (demo)",
  description: "Demo de sistema de reservas com pagamento Pix e confirmação por webhook.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <header className="topbar">
          <Link href="/" className="brand">
            <span className="dot" /> Hotel Aurora
          </Link>
          <nav>
            <Link href="/">Reservar</Link>
            <Link href="/admin">Painel</Link>
          </nav>
        </header>
        <div className="demo-banner">Ambiente de demonstração · dados fictícios · nenhum pagamento real</div>
        <main>{children}</main>
        <footer>
          Demo open source por{" "}
          <a href="https://wcarvalho.dev" target="_blank" rel="noreferrer">
            Wellyngton Carvalho
          </a>
        </footer>
      </body>
    </html>
  );
}
