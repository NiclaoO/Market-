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
  url?: string | null;
  link_original?: string | null;
  linkExterno?: string;
  texto_completo?: string | null;
  idioma?: string | null;
};

type CategoriaFiltro =
  | "Todas"
  | "Mercados"
  | "Política"
  | "Economia"
  | "Tecnologia"
  | "Cripto"
  | "Mundo";

type Ticker = {
  symbol?: string;
  quote?: {
    lastPrice?: number;
    changePercent?: number;
  };
};

type NoticiaRSS = {
  id: string;
  titulo: string;
  link: string;
  imagem: string;
  categoria: Exclude<CategoriaFiltro, "Todas"> | "Geral";
  idioma?: "pt" | "en";
  data: string | null;
};

const categoriasFiltro: CategoriaFiltro[] = [
  "Todas",
  "Mercados",
  "Política",
  "Economia",
  "Tecnologia",
  "Cripto",
  "Mundo",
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

function categoriaCorresponde(
  categoriaNoticia: string | null | undefined,
  categoriaFiltro: CategoriaFiltro,
) {
  return (
    normalizarCategoria(categoriaNoticia) ===
    normalizarCategoria(categoriaFiltro)
  );
}

function normalizarCategoria(categoria: string | null | undefined) {
  return (categoria ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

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
  const linkExterno = noticia.linkExterno;

  if (linkExterno) {
    return (
      <a
        href={linkExterno}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        className={className}
      >
        {children}
      </a>
    );
  }

  return (
    <Link
      href={`/artigo/${encodeURIComponent(String(noticia.id))}`}
      aria-label={ariaLabel}
      className={className}
    >
      {children}
    </Link>
  );
}

// Indica que a notícia externa está em outro idioma (ex.: CryptoSlate
// publica em inglês), para o leitor saber antes de clicar.
function BadgeIdioma({ idioma }: { idioma?: string | null }) {
  if (idioma !== "en") return null;

  return (
    <span className="ml-2 rounded bg-gray-700 px-1.5 py-0.5 text-[10px] font-bold text-gray-300">
      EN
    </span>
  );
}

export default function Home() {
  const [noticias, setNoticias] = useState<Noticia[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [categoriaAtiva, setCategoriaAtiva] =
    useState<CategoriaFiltro>("Todas");
  const [tickers, setTickers] = useState<Ticker[]>([]);
  const [noticiasRSS, setNoticiasRSS] = useState<NoticiaRSS[]>([]);
  const [carregandoRSS, setCarregandoRSS] = useState(true);
  const [erroRSS, setErroRSS] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function buscarNoticiasDoBanco() {
      const { data, error } = await supabase
        .from("noticias")
        .select(
          "id, titulo, categoria, imagem, resumo, texto_completo, link_original",
        )
        .order("created_at", { ascending: false })
        .limit(30)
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

    async function buscarNoticiasRSS() {
      try {
        const resposta = await fetch("/api/noticias-rss", {
          signal: controller.signal,
        });
        const dados: { noticias?: NoticiaRSS[]; error?: string } =
          await resposta.json();

        if (!resposta.ok) {
          throw new Error(
            dados.error ?? "Não foi possível carregar notícias externas.",
          );
        }

        if (!Array.isArray(dados.noticias)) {
          throw new Error("A resposta dos feeds RSS está em formato inválido.");
        }

        setNoticiasRSS(dados.noticias);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Erro ao buscar notícias dos feeds RSS:", error);
          setErroRSS("Não foi possível carregar notícias das fontes externas.");
        }
      } finally {
        if (!controller.signal.aborted) setCarregandoRSS(false);
      }
    }

    buscarNoticiasRSS();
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
  const noticiasBancoFiltradas =
    categoriaAtiva === "Todas"
      ? noticiasValidas
      : noticiasValidas.filter(
          (noticia) => categoriaCorresponde(noticia.categoria, categoriaAtiva),
        );
  const noticiasRSSFiltradas =
    categoriaAtiva === "Todas"
      ? noticiasRSS
      : noticiasRSS.filter(
          (noticia) => categoriaCorresponde(noticia.categoria, categoriaAtiva),
        );
  const noticiasRSSFiltradasSemDuplicatas = noticiasRSSFiltradas.filter(
    (noticia) =>
      !noticiasBancoFiltradas.some(
        (noticiaBanco) => noticiaBanco.link_original === noticia.link,
      ),
  );
  const noticiasRSSComImagem = noticiasRSSFiltradasSemDuplicatas.filter(
    (noticia) => imagemDisponivel(noticia.imagem),
  );
  const noticiasRSSParaExibir: Noticia[] = noticiasRSSComImagem.map(
    (noticia) => ({
      id: noticia.id,
      titulo: noticia.titulo,
      categoria: noticia.categoria,
      imagem: noticia.imagem,
      linkExterno: noticia.link,
      idioma: noticia.idioma,
    }),
  );
  const noticiasFiltradas = [
    ...noticiasBancoFiltradas,
    ...noticiasRSSParaExibir,
  ];
  const noticiasOrdenadas =
    categoriaAtiva === "Todas"
      ? intercalarMercadosECripto(noticiasFiltradas).slice(0, 30)
      : noticiasFiltradas.slice(0, 30);
  const noticiaDestaque = noticiasOrdenadas[0];
  const noticiasSecundarias = noticiasOrdenadas.slice(1, 7);
  const noticiasLateral = noticiasOrdenadas.slice(7, 17);
  const noticiasCarrossel = (
    noticiasValidas.length > 0
      ? noticiasValidas
    : noticiasRSSComImagem.map((noticia) => ({
          id: noticia.id,
          titulo: noticia.titulo,
          categoria: noticia.categoria,
          imagem: noticia.imagem,
          linkExterno: noticia.link,
        }))
  ).slice(0, 10);
  const carregandoConteudo =
    carregando ||
    (noticiasBancoFiltradas.length === 0 &&
      noticiasRSSComImagem.length === 0 &&
      carregandoRSS);

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-white">
      <header className="flex flex-col items-center justify-center border-b border-gray-800 bg-black py-8">
        <h1 className="text-4xl font-black uppercase tracking-widest text-white md:text-5xl">
          Market Atlas
        </h1>

        <nav
          aria-label="Filtrar notícias por categoria"
          className="mt-6 flex max-w-full gap-2 overflow-x-auto px-4 sm:gap-4"
        >
          {categoriasFiltro.map((categoria) => (
            <button
              key={categoria}
              type="button"
              aria-pressed={categoriaAtiva === categoria}
              onClick={() => setCategoriaAtiva(categoria)}
              className={`shrink-0 border-b-2 px-3 py-2 text-xs font-bold uppercase transition-colors sm:px-4 sm:text-sm ${
                categoriaAtiva === categoria
                  ? "border-yellow-400 text-yellow-400"
                  : "border-transparent text-gray-400 hover:text-white"
              }`}
            >
              {categoria}
            </button>
          ))}
        </nav>
      </header>

      {noticiasCarrossel.length > 0 && (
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
      )}

      {tickers.length > 0 && (
        <section
          aria-label="Cotações do mercado"
          className="ticker-carrossel ticker-carrossel-escuro flex h-9 items-center overflow-hidden bg-black text-white"
        >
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
        {carregandoConteudo ? (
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
            Nenhuma notícia encontrada
            {categoriaAtiva !== "Todas" ? ` em ${categoriaAtiva}.` : "."}
          </p>
        ) : (
          <>
            <section
              aria-label="Notícias principais"
              className="flex flex-col gap-8 lg:w-3/4"
            >
              {erro &&
                noticiasBancoFiltradas.length === 0 &&
                noticiasRSSParaExibir.length > 0 && (
                  <p role="status" className="text-sm text-gray-400">
                    Não foi possível carregar o banco de notícias. Exibindo
                    notícias de fontes externas.
                  </p>
                )}
              {noticiaDestaque && (
                <LinkNoticia
                  noticia={noticiaDestaque}
                  ariaLabel={`Ler notícia: ${noticiaDestaque.titulo ?? "Notícia"}`}
                  className="group block"
                >
                  <div className="mb-5 h-64 overflow-hidden rounded-md bg-gray-800 sm:h-80 lg:h-[400px]">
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
                    <BadgeIdioma idioma={noticiaDestaque.idioma} />
                  </span>
                  <h2 className="mb-3 text-3xl font-extrabold leading-tight text-white transition-colors group-hover:text-yellow-400 md:text-4xl">
                    {noticiaDestaque.titulo || "Título indisponível"}
                  </h2>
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
                        <BadgeIdioma idioma={noticia.idioma} />
                      </span>
                      <h3 className="mb-2 text-xl font-bold leading-tight text-white transition-colors group-hover:text-yellow-400">
                        {noticia.titulo || "Título indisponível"}
                      </h3>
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
                          <BadgeIdioma idioma={noticia.idioma} />
                        </span>
                        <h3 className="text-sm font-bold leading-tight text-gray-200 transition-colors group-hover:text-white">
                          {noticia.titulo || "Título indisponível"}
                        </h3>
                      </div>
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

      <section
        aria-labelledby="noticias-externas-titulo"
        className="mx-auto max-w-7xl px-4 pb-12"
      >
        <h2
          id="noticias-externas-titulo"
          className="mb-6 border-b border-gray-800 pb-3 text-2xl font-extrabold text-white"
        >
          Notícias de fontes externas
        </h2>
        {carregandoRSS ? (
          <p role="status" className="text-gray-400">
            Carregando notícias externas...
          </p>
        ) : erroRSS ? (
          <p role="alert" className="text-red-400">
            {erroRSS}
          </p>
        ) : noticiasRSSComImagem.length === 0 ? (
          <p className="text-gray-400">
            Nenhuma notícia externa encontrada
            {categoriaAtiva !== "Todas" ? ` em ${categoriaAtiva}.` : "."}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {noticiasRSSComImagem.map((noticia) => (
              <article
                key={noticia.id}
                className="flex flex-col overflow-hidden rounded-xl border border-gray-800 bg-gray-900"
              >
                <img
                  src={noticia.imagem}
                  alt={noticia.titulo}
                  loading="lazy"
                  className="h-48 w-full border-b border-gray-800 bg-gray-800 object-cover"
                />
                <div className="flex flex-grow flex-col justify-between p-6">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-yellow-400">
                      {noticia.categoria}
                      <BadgeIdioma idioma={noticia.idioma} />
                    </span>
                    <h3 className="mb-4 mt-3 text-lg font-bold leading-snug text-white">
                      {noticia.titulo}
                    </h3>
                    {noticia.data && (
                      <time
                        dateTime={noticia.data}
                        className="text-xs text-gray-500"
                      >
                        {new Intl.DateTimeFormat("pt-BR", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        }).format(new Date(noticia.data))}
                      </time>
                    )}
                  </div>
                  <a
                    href={noticia.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 text-sm text-gray-400 transition-colors hover:text-white"
                  >
                    Ler notícia original ↗
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
