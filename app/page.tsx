"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "../supabaseClient";
import { extrairImagem, imagemDisponivel } from "../lib/noticias";

type Noticia = {
  id: number | string;
  categoria?: string | null;
  titulo?: string | null;
  resumo?: string | null;
  imagem?: string | null;
  texto_completo?: string | null;
};

type Ticker = {
  symbol?: string;
  quote?: {
    lastPrice?: number;
    changePercent?: number;
  };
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

function normalizarCategoria(categoria: string | null | undefined) {
  return (categoria ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

// alterna Mercados e Cripto no topo pra as duas editorias mais
// quentes do portal aparecerem misturadas
function intercalarMercadosECripto(noticias: Noticia[]) {
  const mercados = noticias.filter((noticia) => {
    const categoria = normalizarCategoria(noticia.categoria);
    return categoria === "mercados" || categoria === "exclusivo";
  });
  const cripto = noticias.filter(
    (noticia) => normalizarCategoria(noticia.categoria) === "cripto",
  );
  const outras = noticias.filter((noticia) => {
    const categoria = normalizarCategoria(noticia.categoria);
    return categoria !== "mercados" &&
      categoria !== "exclusivo" &&
      categoria !== "cripto";
  });
  const intercaladas: Noticia[] = [];
  const tamanhoMaximo = Math.max(mercados.length, cripto.length);

  for (let indice = 0; indice < tamanhoMaximo; indice += 1) {
    if (mercados[indice]) intercaladas.push(mercados[indice]);
    if (cripto[indice]) intercaladas.push(cripto[indice]);
  }

  return [...intercaladas, ...outras];
}

function LinkNoticia({
  noticia,
  className,
  ariaLabel,
  children,
}: {
  noticia: Noticia;
  className: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={`/noticia/${encodeURIComponent(String(noticia.id))}`}
      aria-label={ariaLabel}
      className={className}
    >
      {children}
    </Link>
  );
}

export default function Home() {
  const [noticias, setNoticias] = useState<Noticia[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [tickers, setTickers] = useState<Ticker[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    async function buscarNoticiasDoBanco() {
      const { data, error } = await supabase
        .from("noticias")
        .select(
          "id, titulo, categoria, imagem, resumo, texto_completo",
        )
        .order("created_at", { ascending: false })
        .limit(60)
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

  useEffect(() => {
    const controller = new AbortController();

    async function buscarTickers() {
      try {
        const resposta = await fetch("/api/tickers", {
          signal: controller.signal,
        });

        if (!resposta.ok) return;

        const dados = await resposta.json();
        setTickers(
          (dados.results ?? []).filter(
            (ticker: Ticker) => ticker.symbol && ticker.quote,
          ),
        );
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Erro ao buscar tickers da Brapi:", error);
        }
      }
    }

    buscarTickers();
    return () => controller.abort();
  }, []);

  const noticiasValidas = noticias.filter(
    (noticia) =>
      noticia.titulo?.trim() &&
      imagemDisponivel(
        noticia.imagem,
        noticia.texto_completo,
        noticia.resumo,
      ),
  );
  const noticiasOrdenadas = intercalarMercadosECripto(noticiasValidas).slice(
    0,
    30,
  );
  const noticiaDestaque = noticiasOrdenadas[0];
  const noticiasSecundarias = noticiasOrdenadas.slice(1, 7);
  const noticiasLateral = noticiasOrdenadas.slice(7, 17);
  const noticiasCarrossel = noticiasValidas.slice(0, 10);

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-white">
      <section
        aria-label="Últimas notícias"
        className="ticker-carrossel flex h-11 items-center overflow-hidden bg-yellow-400 text-black"
      >
        <span className="relative z-10 h-full shrink-0 bg-yellow-500 px-4 py-3 text-xs font-black uppercase sm:px-6">
          Últimas
        </span>
        <div className="ticker-fade min-w-0 flex-1 overflow-hidden">
          <div className="ticker-faixa flex w-max items-center">
            {[0, 1].map((copia) => (
              <div
                key={copia}
                aria-hidden={copia === 1}
                className="flex shrink-0 items-center"
              >
                {noticiasCarrossel.map((noticia) => (
                  <div key={`${copia}-${noticia.id}`} className="flex items-center">
                    <LinkNoticia
                      noticia={noticia}
                      className="whitespace-nowrap px-5 text-xs font-bold hover:underline sm:text-sm"
                    >
                      {noticia.titulo || "Notícia sem título"}
                    </LinkNoticia>
                    <span aria-hidden="true" className="font-bold opacity-60">
                      |
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {tickers.length > 0 && (
        <section
          aria-label="Cotações do mercado"
          className="ticker-carrossel ticker-carrossel-escuro flex h-9 items-center overflow-hidden bg-black text-white"
        >
          <span className="relative z-10 flex h-full shrink-0 items-center gap-1.5 bg-red-600 px-3 py-2 text-[10px] font-black uppercase tracking-wider sm:px-4">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            Ao vivo
          </span>
          <div className="ticker-fade min-w-0 flex-1 overflow-hidden">
            <div className="ticker-faixa ticker-faixa-escura flex w-max items-center">
              {[0, 1].map((copia) => (
                <div
                  key={copia}
                  aria-hidden={copia === 1}
                  className="flex shrink-0 items-center"
                >
                  {tickers.map((ticker) => {
                    const variacao = ticker.quote?.changePercent ?? 0;
                    return (
                      <div
                        key={`${copia}-${ticker.symbol}`}
                        className="flex items-center whitespace-nowrap px-4 py-2 text-xs sm:text-sm"
                      >
                        <strong className="mr-2">{ticker.symbol}</strong>
                        <span className="mr-2 tabular-nums">
                          {ticker.quote?.lastPrice?.toLocaleString("pt-BR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                        <span
                          className={
                            variacao >= 0
                              ? "text-green-400"
                              : "text-red-400"
                          }
                        >
                          {variacao >= 0 ? "+" : ""}
                          {variacao.toLocaleString("pt-BR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                          %
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <main className="mx-auto mt-8 flex max-w-7xl flex-col gap-8 p-4 lg:flex-row">
        {carregando ? (
          <div
            role="status"
            className="flex min-h-64 w-full items-center justify-center animate-pulse font-bold text-yellow-400"
          >
            A atualizar mercados...
          </div>
        ) : noticiasOrdenadas.length === 0 && erro ? (
          <div
            role="alert"
            className="w-full py-10 text-center text-red-400"
          >
            {erro}
          </div>
        ) : noticiasOrdenadas.length === 0 ? (
          <p className="w-full py-10 text-center text-gray-400">
            Nenhuma notícia encontrada ainda.
          </p>
        ) : (
          <>
            <section
              aria-label="Notícias principais"
              className="flex flex-col gap-8 lg:w-3/4"
            >
              {noticiaDestaque && (
                <LinkNoticia
                  noticia={noticiaDestaque}
                  ariaLabel={`Ler notícia: ${noticiaDestaque.titulo ?? "Notícia"}`}
                  className="group block"
                >
                  <div className="mb-5 h-64 overflow-hidden rounded-md bg-gray-800 sm:h-80 lg:h-[400px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={extrairImagem(
                        noticiaDestaque.imagem,
                        noticiaDestaque.texto_completo,
                        noticiaDestaque.resumo,
                      )}
                      alt={noticiaDestaque.titulo ?? "Capa da notícia"}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <span className="mb-2 block text-xs font-bold uppercase text-yellow-400">
                    {noticiaDestaque.categoria || "Destaque"}
                  </span>
                  <h1 className="mb-3 text-3xl font-extrabold leading-tight text-white transition-colors group-hover:text-yellow-400 md:text-4xl">
                    {noticiaDestaque.titulo || "Título indisponível"}
                  </h1>
                  {noticiaDestaque.resumo && (
                    <p className="line-clamp-3 text-lg text-gray-400">
                      {resumoEmTexto(noticiaDestaque.resumo)}
                    </p>
                  )}
                </LinkNoticia>
              )}

              {noticiasSecundarias.length > 0 && (
                <div className="grid grid-cols-1 gap-6 border-t border-gray-800 pt-6 md:grid-cols-2">
                  {noticiasSecundarias.map((noticia) => (
                    <LinkNoticia
                      key={noticia.id}
                      noticia={noticia}
                      ariaLabel={`Ler notícia: ${noticia.titulo ?? "Notícia"}`}
                      className="group flex flex-col"
                    >
                      <div className="mb-4 h-48 overflow-hidden rounded-md bg-gray-800">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={extrairImagem(
                            noticia.imagem,
                            noticia.texto_completo,
                            noticia.resumo,
                          )}
                          alt={noticia.titulo ?? "Capa da notícia"}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <span className="mb-1 block text-[10px] font-bold uppercase text-yellow-400">
                        {noticia.categoria || "Notícia"}
                      </span>
                      <h2 className="mb-2 text-xl font-bold leading-tight text-white transition-colors group-hover:text-yellow-400">
                        {noticia.titulo || "Título indisponível"}
                      </h2>
                    </LinkNoticia>
                  ))}
                </div>
              )}
            </section>

            {noticiasLateral.length > 0 && (
              <aside className="lg:w-1/4 lg:border-l lg:border-gray-800 lg:pl-6">
                <h2 className="mb-6 inline-block bg-yellow-400 px-3 py-1 text-sm font-extrabold uppercase text-black">
                  Últimas Atualizações
                </h2>
                <div className="flex flex-col gap-6">
                  {noticiasLateral.map((noticia, index) => (
                    <LinkNoticia
                      key={noticia.id}
                      noticia={noticia}
                      ariaLabel={`Ler notícia: ${noticia.titulo ?? "Notícia"}`}
                      className="group flex items-start gap-4 border-b border-gray-800 pb-5 last:border-0"
                    >
                      <div className="flex-1">
                        <span className="mb-1 block text-[10px] font-bold uppercase text-yellow-400">
                          {index + 1} {noticia.categoria || "Geral"}
                        </span>
                        <h3 className="text-sm font-bold leading-tight text-gray-200 transition-colors group-hover:text-white">
                          {noticia.titulo || "Título indisponível"}
                        </h3>
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={extrairImagem(
                          noticia.imagem,
                          noticia.texto_completo,
                          noticia.resumo,
                        )}
                        alt={noticia.titulo ?? "Miniatura"}
                        className="h-20 w-20 shrink-0 rounded bg-gray-800 object-cover object-center"
                      />
                    </LinkNoticia>
                  ))}
                </div>
              </aside>
            )}
          </>
        )}
      </main>
    </div>
  );
}
