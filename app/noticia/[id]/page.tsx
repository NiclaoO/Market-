import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabase } from "../../../supabaseClient";
import { extrairImagem } from "../../../lib/noticias";
import NoticiaCliente from "./noticia-cliente";

// Página de notícia em duas camadas:
//  - este arquivo (servidor): generateMetadata (título/descrição/OG
//    reais pra Google e redes) + JSON-LD NewsArticle no HTML inicial.
//  - noticia-cliente.tsx: renderização e busca com estado.

type Params = { params: Promise<{ id: string }> };

async function buscarNoticia(id: string) {
  try {
    const { data, error } = await supabase
      .from("noticias")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) return { data: null, erro: true };
    return { data, erro: false };
  } catch {
    return { data: null, erro: true };
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const { data } = await buscarNoticia(id);

  if (!data) {
    return { title: "Notícia não encontrada" };
  }

  const titulo = String(data.titulo || "Notícia").trim();
  const descricao = String(data.resumo || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);

  const imagem = extrairImagem(data.imagem, data.resumo, data.texto_completo);

  return {
    // o layout aplica o template "%s | Market Atlas"
    title: titulo,
    description: descricao || undefined,
    openGraph: {
      title: titulo,
      description: descricao || undefined,
      siteName: "Market Atlas",
      locale: "pt_BR",
      type: "article",
      publishedTime:
        data.dataPublicacao ?? data.created_at ?? undefined,
      images: imagem ? [{ url: imagem }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: titulo,
      description: descricao || undefined,
      images: imagem ? [imagem] : undefined,
    },
  };
}

export default async function PaginaNoticia({ params }: Params) {
  const { id } = await params;
  const { data, erro } = await buscarNoticia(id);

  if (!data && !erro) notFound();
  // Em erro de rede/timeout o componente cliente tenta de novo
  // e mostra a mensagem de erro dele.

  const jsonLd = data
    ? JSON.stringify({
        "@context": "https://schema.org",
        "@type": "NewsArticle",
        headline: data.titulo,
        image: [
          extrairImagem(data.imagem, data.resumo, data.texto_completo),
        ],
        datePublished: data.dataPublicacao ?? data.created_at,
        dateModified: data.dataPublicacao ?? data.created_at,
        author: {
          "@type": "Person",
          name: data.autor || "Redação Market Atlas",
        },
        publisher: {
          "@type": "NewsMediaOrganization",
          name: "Market Atlas",
          url: "https://marketatlasx.netlify.app",
        },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": `https://marketatlasx.netlify.app/noticia/${data.id}`,
        },
      }).replace(/</g, "\\u003c")
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}
      <NoticiaCliente />
    </>
  );
}
