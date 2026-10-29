"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { extrairImagem } from "../lib/noticias";

type Noticia = {
  id: number | string;
  categoria?: string | null;
  titulo?: string | null;
  resumo?: string | null;
  imagem?: string | null;
  url?: string | null;
  texto_completo?: string | null;
};

type CategoriaFiltro =
  | "Todas"
  | "Mercados"
  | "Política"
  | "Economia"
  | "Consumo";

const categoriasFiltro: CategoriaFiltro[] = [
  "Todas",
  "Mercados",
  "Política",
  "Economia",
  "Consumo",
];

function resumoEmTexto(resumo: string) {
  const parsed = new DOMParser().parseFromString(resumo, "text/html");
  return (parsed.body.textContent ?? "")
    .replace(
      /\s+(?:data-[\w-]+|src|alt|class|width|height)=["'][\s\S]*$/i,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();
}

export default function Home() {
  const [noticias, setNoticias] = useState<Noticia[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [categoriaAtiva, setCategoriaAtiva] =
    useState<CategoriaFiltro>("Todas");

  useEffect(() => {
    const controller = new AbortController();

    async function buscarNoticiasDoBanco() {
      const { data, error } = await supabase
        .from("noticias")
        .select("*")
        .order("created_at", { ascending: false })
        .abortSignal(controller.signal);

      if (controller.signal.aborted) return;

      if (error) {
        console.error("Erro ao buscar notícias no Supabase:", error);
        setErro("Não foi possível carregar as notícias do banco de dados.");
      } else {
        setNoticias(data ?? []);
      }

      setCarregando(false);
    }

    buscarNoticiasDoBanco().catch((error: unknown) => {
      if (controller.signal.aborted) return;

      console.error("Erro inesperado ao buscar notícias no Supabase:", error);
      setErro("Não foi possível carregar as notícias do banco de dados.");
      setCarregando(false);
    });

    return () => controller.abort();
  }, []);

  const noticiasFiltradas =
    categoriaAtiva === "Todas"
      ? noticias
      : noticias.filter((noticia) => noticia.categoria === categoriaAtiva);

  return (
    <main className="min-h-screen bg-white font-sans text-black">
      <header className="border-b border-gray-800 bg-black py-4">
        <div className="mx-auto max-w-[1400px] px-4 text-center">
          <h1 className="text-[35px] font-bold uppercase leading-tight tracking-tight md:text-[40px]">
            Market Atlas
          </h1>
        </div>
      </header>

      <section className="mx-auto mt-10 flex max-w-7xl flex-col gap-8 p-4 lg:flex-row">
        <div className="lg:w-3/4">
        <nav
          aria-label="Filtrar notícias por categoria"
          className="mb-8 flex gap-4 overflow-x-auto border-b border-gray-200 pb-4"
        >
          {categoriasFiltro.map((categoria) => (
            <button
              key={categoria}
              type="button"
              aria-pressed={categoriaAtiva === categoria}
              onClick={() => setCategoriaAtiva(categoria)}
              className={`shrink-0 px-4 py-2 font-bold transition-colors ${
                categoriaAtiva === categoria
                  ? "border-b-2 border-green-500 text-green-500"
                  : "text-gray-500 hover:text-black"
              }`}
            >
              {categoria}
            </button>
          ))}
        </nav>

        {carregando && (
          <div
            role="status"
            className="flex h-64 items-center justify-center animate-pulse font-bold text-green-600"
          >
            A atualizar mercados...
          </div>
        )}

        {erro && (
          <div role="alert" className="py-10 text-center text-red-600">
            {erro}
          </div>
        )}

        {!carregando &&
          !erro &&
          noticiasFiltradas.length === 0 && (
            <p className="py-10 text-center text-gray-400">
              Nenhuma notícia encontrada
              {categoriaAtiva !== "Todas" ? ` em ${categoriaAtiva}.` : "."}
            </p>
          )}

        {!carregando &&
          !erro &&
          noticiasFiltradas.length > 0 && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {noticiasFiltradas.slice(0, 3).map((noticia) => (
                <Link
                  key={noticia.id}
                  href={`/noticia/${noticia.id}`}
                  aria-label={`Ler notícia: ${noticia.titulo ?? "Notícia"}`}
                  className="group flex cursor-pointer flex-col"
                >
                  <div className="mb-3 h-48 overflow-hidden bg-gray-100">
                    <img
                      src={extrairImagem(
                        noticia.imagem,
                        noticia.resumo,
                        noticia.texto_completo,
                      )}
                      alt={noticia.titulo ?? ""}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <h3 className="mb-2 text-xl font-bold leading-tight text-black transition-colors group-hover:text-blue-600">
                    {noticia.titulo || "Título indisponível"}
                  </h3>
                  {noticia.resumo && (
                    <p className="line-clamp-3 text-sm text-gray-600">
                      {resumoEmTexto(noticia.resumo)}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>

        {!carregando && !erro && noticiasFiltradas.length > 3 && (
          <aside className="lg:w-1/4 lg:border-l lg:border-gray-200 lg:pl-6">
            <h2 className="mb-6 inline-block bg-cyan-400 px-3 py-1 text-sm font-extrabold uppercase text-black">
              Mais Lidas
            </h2>
            <div className="flex flex-col gap-5">
              {noticiasFiltradas.slice(3, 8).map((noticia, index) => (
                <Link
                  key={noticia.id}
                  href={`/noticia/${noticia.id}`}
                  aria-label={`Ler notícia: ${noticia.titulo ?? "Notícia"}`}
                  className="group flex cursor-pointer items-start gap-4 border-b border-gray-200 pb-4 last:border-0"
                >
                  <div className="flex-1">
                    <span className="mb-1 block text-xs font-bold uppercase text-cyan-700">
                      {index + 1} {noticia.categoria || "Mercados"}
                    </span>
                    <h3 className="text-sm font-bold leading-tight text-black group-hover:text-blue-600">
                      {noticia.titulo || "Título indisponível"}
                    </h3>
                  </div>
                  <img
                    src={extrairImagem(
                      noticia.imagem,
                      noticia.resumo,
                      noticia.texto_completo,
                    )}
                    alt={noticia.titulo ?? ""}
                    className="h-20 w-20 shrink-0 bg-gray-100 object-cover object-center"
                  />
                </Link>
              ))}
            </div>
          </aside>
        )}
      </section>
    </main>
  );
}
