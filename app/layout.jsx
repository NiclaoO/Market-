import "./globals.css";

const SITE_URL = "https://marketatlasx.netlify.app"; // troque quando tiver domínio próprio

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
