import "./globals.css";

export const metadata = {
  title: "Market Atlas",
  description:
    "Global financial news and clear explanations of the forces shaping economies, markets and businesses.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
