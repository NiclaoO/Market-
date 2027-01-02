import Link from "next/link";
import "./globals.css";

const SITE_URL = "https://marketatlasx.netlify.app"; // troque quando tiver domínio próprio

const EDITORIAS_MENU = [
  ["Últimas", "/"],
  ["Mercados", "/categoria/mercados"],
  ["Economia", "/categoria/economia"],
  ["Empresas", "/categoria/empresas"],
  ["Investimentos", "/categoria/investimentos"],
  ["Finanças Pessoais", "/categoria/financas-pessoais"],
  ["Política", "/categoria/politica"],
  ["Tecnologia", "/categoria/tecnologia"],
  ["Cripto", "/categoria/cripto"],
  ["Mundo", "/categoria/mundo"],
];

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Market Atlas — Notícias de Mercados, Economia e Cripto",
    template: "%s | Market Atlas",
  },
  description:
    "Notícias em tempo real sobre bolsa, economia, política, tecnologia e cripto, com cotações da B3 e as forças que movem os mercados.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Market Atlas",
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "NewsMediaOrganization",
  name: "Market Atlas",
  url: SITE_URL,
  inLanguage: "pt-BR",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>
        <header className="sticky top-0 z-40 border-b border-gray-800 bg-black/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center gap-5 px-4 py-3">
            <Link
              href="/"
              className="shrink-0 text-lg font-black uppercase tracking-widest text-white transition-colors hover:text-yellow-400 md:text-xl"
            >
              Market Atlas
            </Link>
            <nav
              aria-label="Editorias"
              className="flex min-w-0 flex-1 gap-1 overflow-x-auto text-xs font-bold uppercase tracking-wider sm:gap-2 sm:text-sm"
            >
              {EDITORIAS_MENU.map(([rotulo, href]) => (
                <Link
                  key={rotulo}
                  href={href}
                  className="shrink-0 rounded px-2.5 py-1.5 text-gray-400 transition-colors hover:bg-gray-900 hover:text-yellow-400 sm:px-3"
                >
                  {rotulo}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <footer className="border-t border-gray-800 bg-black px-4 py-8 text-center text-xs leading-relaxed text-gray-500">
          <p className="font-bold uppercase tracking-widest text-gray-400">
            Market Atlas
          </p>
          <p className="mt-2">
            © {new Date().getFullYear()} Market Atlas · Todos os direitos
            reservados
          </p>
        </footer>
      </body>
    </html>
  );
}
