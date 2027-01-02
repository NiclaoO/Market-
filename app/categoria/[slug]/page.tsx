import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "../../../supabaseClient";
import { extrairImagem, imagemDisponivel } from "../../../lib/noticias";

// Página de editoria (server-side): lista os artigos da categoria
// com metadata própria pra Google. Mesmo padrão da /noticia/[id].

const EDITORIAS: Record<string, string> = {
  mercados: "Mercados",
  economia: "Economia",
  politica: "Política",
  tecnologia: "Tecnologia",
  cripto: "Cripto",
  mundo: "Mundo",
  empresas: "Empresas",
  investimentos: "Investimentos",
  "financas-pessoais": "Finanças Pessoais",
  geral: "Geral",
};

type Params = { params: Promise<{ slug: string }> };

type Noticia = {
  id: number | string;
  titulo?: string | null;
  resumo?: string | null;
  imagem?: string | null;
  texto_completo?: string | null;
  categoria?: string | null;
  created_at?: string | null;
};

function normalizar(valor: string | null | undefined) {
  return (valor ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

async function buscarEditoria(slug: string) {
  const nome = EDITORIAS[slug];
  if (!nome) return { nome: null, noticias: [] as Noticia[] };

  try {
    // filtro por normalização (acentos/maiúsculas) espelha o da home
    const { data } = await supabase
      .from("noticias")
      .select("id, titulo, resumo, imagem, texto_completo, categoria, created_at")
      .order("created_at", { ascending: false })
      .limit(500);

    const noticias = (data ?? []).filter(
      (n: Noticia) => normalizar(n.categoria) === normalizar(nome),
    );
    return { nome, noticias };
  } catch {
    return { nome, noticias: [] as Noticia[] };
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const nome = EDITORIAS[slug];
  if (!nome) return { title: "Editoria não encontrada" };

  return {
    // o layout aplica o template "%s | Market Atlas"
    title: `${nome} — últimas notícias`,
    description: `Notícias de ${nome.toLowerCase()} em tempo real: mercados, empresas, economia e os fatos que movem os investimentos.`,
    openGraph: {
      title: `${nome} | Market Atlas`,
      description: `As últimas notícias de ${nome.toLowerCase()} no Market Atlas.`,
      siteName: "Market Atlas",
      locale: "pt_BR",
      type: "website",
    },
  };
}

export default async function PaginaEditoria({ params }: Params) {
  const { slug } = await params;
  const { nome, noticias } = await buscarEditoria(slug);
  if (!nome) notFound();
  const validas = noticias.filter((n) =>
    imagemDisponivel(n.imagem, n.texto_completo, n.resumo),
  );

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-8">
      <nav
        aria-label="Trilha de navegação"
        className="mb-6 text-xs font-bold uppercase tracking-wider text-gray-500"
      >
        <Link href="/" className="hover:text-yellow-400">
          Início
        </Link>
        <span className="mx-2">›</span>
        <span className="text-yellow-400">{nome ?? "Editoria"}</span>
      </nav>

      <h1 className="mb-8 border-b-2 border-yellow-400 pb-3 text-3xl font-extrabold uppercase tracking-wide text-white md:text-4xl">
        {nome ?? "Editoria não encontrada"}
      </h1>

      {validas.length === 0 ? (
        <p className="py-16 text-center text-gray-400">
          Nenhuma notícia publicada nesta editoria ainda — volte em alguns
          minutos, o cron atualiza a cada 30.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {validas.slice(0, 60).map((noticia) => (
            <Link
              key={noticia.id}
              href={`/noticia/${encodeURIComponent(String(noticia.id))}`}
              className="group flex flex-col overflow-hidden rounded-xl border border-gray-800 bg-gray-900 transition hover:border-yellow-400/60"
            >
              <div className="h-44 overflow-hidden bg-gray-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={extrairImagem(
                    noticia.imagem,
                    noticia.texto_completo,
                    noticia.resumo,
                  )}
                  alt={noticia.titulo ?? "Capa da notícia"}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="flex flex-col gap-2 p-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-yellow-400">
                  {noticia.categoria || nome}
                </span>
                <h2 className="text-lg font-bold leading-snug text-white group-hover:text-yellow-400">
                  {noticia.titulo || "Título indisponível"}
                </h2>
                {noticia.created_at && (
                  <time
                    dateTime={noticia.created_at}
                    className="mt-auto text-xs text-gray-500"
                  >
                    {new Intl.DateTimeFormat("pt-BR", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(noticia.created_at))}
                  </time>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
