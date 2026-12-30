"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { supabase } from "../../../supabaseClient";
import { extrairImagem } from "../../../lib/noticias";

type Noticia = {
  id: number | string;
  categoria?: string | null;
  titulo?: string | null;
  resumo?: string | null;
  imagem?: string | null;
  url?: string | null;
  autor?: string | null;
  created_at?: string | null;
  dataPublicacao?: string | null;
  texto_completo?: string | null;
};

export default function NoticiaPage() {
  const params = useParams<{ id: string }>();
  const [noticia, setNoticia] = useState<Noticia | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const dataPublicacao = noticia?.dataPublicacao ?? noticia?.created_at;
  const dataNoticia = dataPublicacao
    ? new Date(dataPublicacao)
    : null;
  const dataFormatada =
    dataNoticia && !Number.isNaN(dataNoticia.getTime())
      ? new Intl.DateTimeFormat("pt-BR", {
          dateStyle: "long",
          timeStyle: "short",
        }).format(dataNoticia)
      : "Data não informada";

  useEffect(() => {
    const controller = new AbortController();

    async function buscarNoticia() {
      const { data, error } = await supabase
        .from("noticias")
        .select("*")
        .eq("id", params.id)
        .abortSignal(controller.signal)
        .single();

      if (controller.signal.aborted) return;

      if (error) {
        console.error("Erro ao buscar notícia no Supabase:", error);
        setErro(
          error.code === "PGRST116"
            ? "Esta notícia não foi encontrada ou não está mais disponível."
            : "Não foi possível carregar a notícia do banco de dados.",
        );
      } else {
        setNoticia({
          ...data,
          texto_completo: data.texto_completo
            ? DOMPurify.sanitize(data.texto_completo, {
                USE_PROFILES: { html: true },
              })
            : null,
        });
      }

      setCarregando(false);
    }

    buscarNoticia().catch((error: unknown) => {
      if (controller.signal.aborted) return;

      console.error("Erro inesperado ao buscar notícia no Supabase:", error);
      setErro("Não foi possível carregar a notícia do banco de dados.");
      setCarregando(false);
    });

    return () => controller.abort();
  }, [params.id]);

  return (
    <main className="min-h-screen bg-[#0B0B0B] font-sans text-white">
      <header className="border-b border-gray-800 bg-black py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4">
          <Link
            href="/"
            className="text-2xl font-bold uppercase tracking-tight transition-colors hover:text-[#00D053]"
          >
            MARKET ATLAS
          </Link>
          <span className="text-xs text-gray-400">Notícias Exclusivas</span>
        </div>
      </header>

      <article className="mx-auto max-w-4xl px-4 pb-20 pt-10">
        {carregando && (
          <p role="status" className="py-20 text-center font-bold text-[#00D053]">
            Carregando notícia...
          </p>
        )}

        {erro && (
          <div role="alert" className="py-20 text-center">
            <p className="text-red-400">{erro}</p>
            <Link
              href="/"
              className="mt-5 inline-block text-sm text-[#00D053] hover:underline"
            >
              Voltar para a página inicial
            </Link>
          </div>
        )}

        {noticia && (
          <>
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "NewsArticle",
                  headline: noticia.titulo,
                  image: [
                    extrairImagem(
                      noticia.imagem,
                      noticia.resumo,
                      noticia.texto_completo,
                    ),
                  ],
                  datePublished: noticia.dataPublicacao ?? noticia.created_at,
                  dateModified: noticia.dataPublicacao ?? noticia.created_at,
                  author: {
                    "@type": "Person",
                    name: noticia.autor || "Redação Market Atlas",
                  },
                  publisher: {
                    "@type": "NewsMediaOrganization",
                    name: "Market Atlas",
                    url: "https://marketatlasx.netlify.app",
                  },
                  mainEntityOfPage: {
                    "@type": "WebPage",
                    "@id": `https://marketatlasx.netlify.app/noticia/${noticia.id}`,
                  },
                }).replace(/</g, "\\u003c"),
              }}
            />
            <div className="mb-6">
              <span className="text-xs font-bold uppercase tracking-widest text-[#00D053]">
                {noticia.categoria || "Notícias"}
              </span>
              <h1 className="mb-4 mt-3 text-[32px] font-bold leading-tight tracking-tight text-gray-100 md:text-[42px]">
                {noticia.titulo || "Título indisponível"}
              </h1>
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <span className="font-semibold text-gray-300">
                  {noticia.autor || "Redação Market Atlas"}
                </span>
                <span aria-hidden="true">|</span>
                <time dateTime={noticia.dataPublicacao ?? undefined}>
                  {dataFormatada}
                </time>
              </div>
            </div>
            <img
              src={extrairImagem(
                noticia.imagem,
                noticia.resumo,
                noticia.texto_completo,
              )}
              alt={noticia.titulo || ""}
              className="mb-8 aspect-[16/9] w-full border border-gray-800 bg-gray-900 object-cover"
            />
            {noticia.texto_completo ? (
              <div
                className="article-content max-w-none font-serif text-lg leading-relaxed text-gray-300"
                dangerouslySetInnerHTML={{ __html: noticia.texto_completo }}
              />
            ) : (
              <div className="max-w-none whitespace-pre-wrap font-serif text-lg leading-relaxed text-gray-300">
                {noticia.resumo ||
                  "O texto desta matéria ainda não foi cadastrado."}
              </div>
            )}
            {noticia.url && (
              <a
                href={noticia.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-8 inline-block rounded bg-[#00D053] px-5 py-3 font-bold text-black transition-colors hover:bg-green-400"
              >
                Ler matéria completa na fonte
              </a>
            )}
          </>
        )}
      </article>
    </main>
  );
}
