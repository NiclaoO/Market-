"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

type Noticia = {
  id: number | string;
  destaque?: boolean;
  categoria?: string | null;
  titulo?: string | null;
  resumo?: string | null;
  imagem?: string | null;
  url?: string | null;
};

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

  const noticiaPrincipal = noticias[0];
  const noticiasSecundarias = noticias.slice(1, 4);

  return (
    <main className="min-h-screen bg-[#0B0B0B] font-sans text-white">
      <header className="border-b border-gray-800 bg-black py-4">
        <div className="mx-auto max-w-[1400px] px-4 text-center">
          <h1 className="text-[35px] font-bold uppercase leading-tight tracking-tight md:text-[40px]">
            Market Atlas
          </h1>
          <nav
            aria-label="Categorias"
            className="mt-4 flex justify-center gap-2 text-xs font-semibold"
          >
            <span className="cursor-pointer bg-[#1A1A1A] px-3 py-2 text-gray-300 transition-colors hover:bg-gray-700">
              Negócios
            </span>
            <span className="cursor-pointer bg-[#1A1A1A] px-3 py-2 text-gray-300 transition-colors hover:bg-gray-700">
              Mercados
            </span>
            <span className="cursor-pointer bg-[#00D053] px-3 py-2 font-bold text-black">
              Summit 2026
            </span>
            <span className="cursor-pointer bg-[#1A1A1A] px-3 py-2 text-gray-300 transition-colors hover:bg-gray-700">
              Tech
            </span>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-[1400px] px-4 py-10">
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

        {!carregando && !erro && noticias.length === 0 && (
          <p className="py-10 text-center text-gray-400">
            Nenhuma notícia recente foi encontrada.
          </p>
        )}

        {!carregando && !erro && noticias.length > 0 && (
          <div className="grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-12">
            {noticiaPrincipal && (
              <article className="group flex flex-col lg:col-span-6">
                <Link
                  href={`/noticia/${noticiaPrincipal.id}`}
                  aria-label={`Ler notícia: ${noticiaPrincipal.titulo ?? "Notícia"}`}
                  className="flex h-full flex-col"
                >
                  <div className="relative mb-4 aspect-[16/9] w-full overflow-hidden border border-gray-800 bg-gray-900">
                    {noticiaPrincipal.imagem ? (
                      <img
                        src={noticiaPrincipal.imagem}
                        alt={noticiaPrincipal.titulo ?? ""}
                        className="h-full w-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-105 group-hover:opacity-100"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm font-bold tracking-widest text-gray-500">
                        MARKET ATLAS
                      </div>
                    )}
                  </div>
                  <div className="mb-2 flex items-center gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#00D053]">
                      {noticiaPrincipal.categoria || "Mercados"}
                    </span>
                    <span aria-hidden="true" className="text-xs text-[#00D053]">
                      ★
                    </span>
                  </div>
                  <h2 className="mb-3 text-3xl font-bold leading-[1.1] tracking-tight text-white transition-colors group-hover:text-[#00D053] md:text-[34px]">
                    {noticiaPrincipal.titulo || "Título indisponível"}
                  </h2>
                  {noticiaPrincipal.resumo && (
                    <p className="line-clamp-3 font-serif text-sm leading-relaxed text-gray-400 md:text-[15px]">
                      {resumoEmTexto(noticiaPrincipal.resumo)}
                    </p>
                  )}
                </Link>
              </article>
            )}

            <div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:col-span-6">
              {noticiasSecundarias.map((noticia) => (
                <article key={noticia.id} className="group flex flex-col">
                  <Link
                    href={`/noticia/${noticia.id}`}
                    aria-label={`Ler notícia: ${noticia.titulo ?? "Notícia"}`}
                    className="flex h-full flex-col"
                  >
                    <div className="relative mb-3 aspect-[16/9] w-full overflow-hidden border border-gray-800 bg-gray-900">
                      {noticia.imagem ? (
                        <img
                          src={noticia.imagem}
                          alt={noticia.titulo ?? ""}
                          className="h-full w-full object-cover opacity-85 transition-opacity group-hover:opacity-100"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs font-bold tracking-widest text-gray-500">
                          MARKET ATLAS
                        </div>
                      )}
                    </div>
                    <span className="mb-1 text-[10px] font-bold uppercase tracking-widest text-[#00D053]">
                      {noticia.categoria || "Notícias"}
                    </span>
                    <h3 className="text-[17px] font-bold leading-tight tracking-tight text-gray-100 transition-colors group-hover:text-[#00D053]">
                      {noticia.titulo || "Título indisponível"}
                    </h3>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
