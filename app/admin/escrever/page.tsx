"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { supabase } from "../../../supabaseClient";

function urlImagemValida(valor: string): boolean {
  try {
    const url = new URL(valor);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function formatarConteudo(conteudo: string): string {
  return conteudo
    .split(/\r?\n/)
    .map((paragrafo) => paragrafo.trim())
    .filter(Boolean)
    .map(
      (paragrafo) =>
        `<p>${paragrafo
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;")}</p>`,
    )
    .join("\n");
}

export default function EscreverArtigo() {
  const [titulo, setTitulo] = useState("");
  const [imagem, setImagem] = useState("");
  const [conteudo, setConteudo] = useState("");
  const [status, setStatus] = useState("");
  const [erro, setErro] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [noticiaPublicada, setNoticiaPublicada] = useState<string | null>(null);

  async function publicar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setStatus("");
    setNoticiaPublicada(null);
    setErro(false);

    const tituloLimpo = titulo.trim();
    const imagemLimpa = imagem.trim();
    const conteudoLimpo = conteudo.trim();
    if (
      !tituloLimpo ||
      !conteudoLimpo ||
      !urlImagemValida(imagemLimpa)
    ) {
      setErro(true);
      setStatus(
        "Informe o título, o conteúdo e uma URL de imagem HTTP ou HTTPS válida.",
      );
      return;
    }

    setPublicando(true);
    setStatus("Publicando artigo...");

    try {
      const { data, error } = await supabase
        .from("noticias")
        .insert({
          titulo: tituloLimpo,
          imagem: imagemLimpa,
          categoria: "Exclusivo",
          link_original: null,
          texto_completo: formatarConteudo(conteudoLimpo),
        })
        .select("id")
        .single();

      if (error) {
        console.error("Erro ao publicar artigo no Supabase:", error);
        setErro(true);
        setStatus(
          error.code === "42501"
            ? "O Supabase bloqueou a publicação. Verifique a política de inserção da tabela noticias."
            : `Não foi possível publicar: ${error.message}`,
        );
        return;
      }

      setTitulo("");
      setImagem("");
      setConteudo("");
      setNoticiaPublicada(`/artigo/${encodeURIComponent(String(data.id))}`);
      setStatus("Artigo publicado com sucesso.");
    } catch (error) {
      console.error("Erro inesperado ao publicar artigo:", error);
      setErro(true);
      setStatus("Ocorreu um erro inesperado ao publicar o artigo.");
    } finally {
      setPublicando(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-white">
      <section className="mx-auto max-w-2xl">
        <Link
          href="/"
          className="mb-6 inline-block text-sm text-gray-400 transition-colors hover:text-white"
        >
          Voltar ao portal
        </Link>

        <h1 className="mb-6 text-2xl font-bold text-yellow-500">
          Publicar novo artigo
        </h1>

        <form
          onSubmit={publicar}
          className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900 p-6"
        >
          <label htmlFor="titulo" className="text-sm font-semibold">
            Título
          </label>
          <input
            id="titulo"
            value={titulo}
            onChange={(evento) => setTitulo(evento.target.value)}
            maxLength={300}
            autoComplete="off"
            placeholder="Título do artigo"
            required
            disabled={publicando}
            className="rounded border border-slate-700 bg-slate-950 p-3 text-white outline-none focus:border-yellow-500 disabled:opacity-60"
          />

          <label htmlFor="imagem" className="text-sm font-semibold">
            URL da imagem de capa
          </label>
          <input
            id="imagem"
            type="url"
            inputMode="url"
            value={imagem}
            onChange={(evento) => setImagem(evento.target.value)}
            placeholder="https://exemplo.com/imagem.jpg"
            required
            disabled={publicando}
            className="rounded border border-slate-700 bg-slate-950 p-3 text-white outline-none focus:border-yellow-500 disabled:opacity-60"
          />

          <label htmlFor="conteudo" className="text-sm font-semibold">
            Texto do artigo
          </label>
          <textarea
            id="conteudo"
            value={conteudo}
            onChange={(evento) => setConteudo(evento.target.value)}
            maxLength={50000}
            placeholder="Escreva o texto da notícia aqui. Use Enter para separar os parágrafos."
            required
            disabled={publicando}
            rows={14}
            className="resize-y rounded border border-slate-700 bg-slate-950 p-3 text-white outline-none focus:border-yellow-500 disabled:opacity-60"
          />

          {urlImagemValida(imagem.trim()) && (
            <img
              src={imagem.trim()}
              alt="Prévia da imagem de capa"
              className="max-h-64 w-full rounded border border-slate-700 object-cover"
            />
          )}

          <button
            type="submit"
            disabled={publicando}
            className="mt-2 rounded bg-yellow-500 p-3 font-bold text-slate-950 transition-colors hover:bg-yellow-400 disabled:cursor-wait disabled:opacity-60"
          >
            {publicando ? "Publicando..." : "Publicar no portal"}
          </button>
        </form>

        {status && (
          <p
            role={erro ? "alert" : "status"}
            className={`mt-5 font-semibold ${
              erro ? "text-red-400" : "text-gray-300"
            }`}
          >
            {status}
          </p>
        )}

        {noticiaPublicada && (
          <Link
            href={noticiaPublicada}
            className="mt-3 inline-block text-sm text-yellow-400 hover:underline"
          >
            Ver artigo publicado
          </Link>
        )}
      </section>
    </main>
  );
}
