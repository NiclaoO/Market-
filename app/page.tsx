"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

type Noticia = {
  id: number | string;
  categoria?: string | null;
  titulo?: string | null;
  resumo?: string | null;
  imagem?: string | null;
  url?: string | null;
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
    <main className="min-h-screen bg-[#0B0B0B] font-sans text-white">
      <header className="border-b border-gray-800 bg-black py-4">
        <div className="mx-auto max-w-[1400px] px-4 text-center">
          <h1 className="text-[35px] font-bold uppercase leading-tight tracking-tight md:text-[40px]">
            Market Atlas
          </h1>
        </div>
      </header>

      <section className="mx-auto max-w-[1400px] px-4 py-10">
        <nav
          aria-label="Filtrar notícias por categoria"
          className="mb-8 flex gap-4 overflow-x-auto border-b border-gray-700 pb-4"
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
                  : "text-gray-400 hover:text-white"
              }`}
            >
              {categoria}
            </button>
          ))}
        </nav>

        {carregando && (
          <div
            role="status"
            className="flex h-64 items-center justify-center animate-pulse font-bold text-[#00D053]"
          >
            A atualizar mercados...
          </div>
        )}

        {erro && (
          <div role="alert" className="py-10 text-center text-red-500">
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
              {noticiasFiltradas.map((noticia) => (
                <Link
                  key={noticia.id}
                  href={`/noticia/${noticia.id}`}
                  aria-label={`Ler notícia: ${noticia.titulo ?? "Notícia"}`}
                  className="group rounded-lg border border-slate-800 bg-slate-900 p-5 transition-colors hover:bg-slate-800"
                >
                  {noticia.imagem && (
                    <div className="mb-4 aspect-[16/9] overflow-hidden bg-gray-800">
                      <img
                        src={noticia.imagem}
                        alt={noticia.titulo ?? ""}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                  )}
                  <h3 className="mb-3 text-lg font-bold leading-tight text-white transition-colors group-hover:text-[#00D053]">
                    {noticia.titulo || "Título indisponível"}
                  </h3>
                  {noticia.resumo && (
                    <p className="line-clamp-3 text-sm text-gray-400">
                      {resumoEmTexto(noticia.resumo)}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
      </section>
    </main>
  );
}
