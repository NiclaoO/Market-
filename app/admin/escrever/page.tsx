"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState, type FormEvent } from "react";
import DOMPurify from "dompurify";
import "react-quill-new/dist/quill.snow.css";
import { supabase } from "../../../supabaseClient";

const ReactQuill = dynamic(() => import("react-quill-new"), { ssr: false });

const editorModules = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ["bold", "italic", "underline", "strike"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["blockquote", "link"],
    ["clean"],
  ],
};

const categorias = [
  "Exclusivo",
  "Mercados",
  "Política",
  "Economia",
  "Tecnologia",
  "Cripto",
  "Mundo",
];

function urlImagemValida(valor: string): boolean {
  try {
    const url = new URL(valor);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export default function EscreverArtigo() {
  const [titulo, setTitulo] = useState("");
  const [imagem, setImagem] = useState("");
  const [categoria, setCategoria] = useState("Exclusivo");
  const [conteudo, setConteudo] = useState("");
  const [status, setStatus] = useState("");
  const [erro, setErro] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [noticiaPublicada, setNoticiaPublicada] = useState<string | null>(null);
  const [erroImagem, setErroImagem] = useState(false);

  async function publicar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setStatus("");
    setNoticiaPublicada(null);
    setErro(false);

    const tituloLimpo = titulo.trim();
    const imagemLimpa = imagem.trim();
    const conteudoLimpo = DOMPurify.sanitize(conteudo, {
      USE_PROFILES: { html: true },
    });
    const textoConteudo = new DOMParser()
      .parseFromString(conteudoLimpo, "text/html")
      .body.textContent?.replace(/\u00a0/g, " ")
      .trim();
    if (
      !tituloLimpo ||
      !textoConteudo ||
      (imagemLimpa && !urlImagemValida(imagemLimpa))
    ) {
      setErro(true);
      setStatus(
        "Informe o título e o conteúdo do artigo. Se incluir imagem, use uma URL HTTP ou HTTPS válida.",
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
          imagem:
            imagemLimpa ||
            "https://placehold.co/800x500/1e293b/ffffff?text=Exclusivo",
          categoria,
          link_original: null,
          texto_completo: conteudoLimpo,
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
      setErroImagem(false);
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
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#070b14]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link
              href="/"
              className="shrink-0 rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-400 transition hover:border-slate-700 hover:text-white"
            >
              ← Voltar ao portal
            </Link>
            <span className="hidden text-sm font-medium text-slate-500 sm:inline">
              /
            </span>
            <h1 className="truncate text-sm font-semibold text-amber-400">
              Novo Artigo
            </h1>
            <Link
              href="/admin/painel"
              className="hidden rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-400 transition hover:border-slate-700 hover:text-white sm:inline-block"
            >
              ⚙️ Painel
            </Link>
          </div>

          <button
            type="submit"
            form="form-artigo"
            disabled={publicando}
            className="shrink-0 rounded-lg bg-amber-400 px-3 py-2 text-sm font-bold text-slate-950 transition hover:bg-amber-300 disabled:cursor-wait disabled:opacity-50 sm:px-5"
          >
            {publicando ? "Publicando..." : "Publicar no portal"}
          </button>
        </div>
      </header>

      <form
        id="form-artigo"
        onSubmit={publicar}
        className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-3"
      >
        <div className="space-y-6 lg:col-span-2">
          {status && (
            <div
              role={erro ? "alert" : "status"}
              className={`rounded-lg border px-4 py-3 text-sm font-medium ${
                erro
                  ? "border-red-500/30 bg-red-500/10 text-red-400"
                  : status === "Artigo publicado com sucesso."
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300"
              }`}
            >
              {status}
            </div>
          )}

          {noticiaPublicada && (
            <Link
              href={noticiaPublicada}
              className="inline-block text-sm text-amber-400 hover:underline"
            >
              Ver artigo publicado
            </Link>
          )}

          <label htmlFor="titulo" className="sr-only">
            Título do artigo
          </label>
          <input
            id="titulo"
            type="text"
            value={titulo}
            onChange={(evento) => setTitulo(evento.target.value)}
            maxLength={300}
            autoComplete="off"
            placeholder="Digite o título da notícia..."
            required
            disabled={publicando}
            className="w-full border-b border-slate-800 bg-transparent pb-4 text-3xl font-extrabold tracking-tight text-white outline-none placeholder:text-slate-600 focus:border-amber-400 disabled:opacity-60 sm:text-4xl"
          />

          <label htmlFor="conteudo" className="sr-only">
            Texto do artigo
          </label>
          <div className="quill-dark overflow-hidden rounded-xl border border-slate-800 bg-[#0d1321]">
            <ReactQuill
              id="conteudo"
              theme="snow"
              value={conteudo}
              onChange={setConteudo}
              modules={editorModules}
              readOnly={publicando}
              placeholder="Escreva o corpo da notícia aqui..."
            />
          </div>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="space-y-5 rounded-xl border border-slate-800 bg-[#0d1321] p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Configurações
            </h2>

            <div>
              <label
                htmlFor="categoria"
                className="mb-2 block text-xs font-medium text-slate-400"
              >
                Categoria
              </label>
              <select
                id="categoria"
                value={categoria}
                onChange={(evento) => setCategoria(evento.target.value)}
                disabled={publicando}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400 disabled:opacity-60"
              >
                {categorias.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="imagem"
                className="mb-2 block text-xs font-medium text-slate-400"
              >
                URL da imagem de capa
              </label>
              <input
                id="imagem"
                type="url"
                inputMode="url"
                value={imagem}
                onChange={(evento) => {
                  setImagem(evento.target.value);
                  setErroImagem(false);
                }}
                placeholder="https://exemplo.com/imagem.jpg"
                disabled={publicando}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-amber-400 disabled:opacity-60"
              />
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-slate-400">
                Pré-visualização da capa
              </span>
              <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-700 bg-[#070b14]">
                {imagem.trim() && urlImagemValida(imagem.trim()) && !erroImagem ? (
                  <img
                    src={imagem.trim()}
                    alt="Pré-visualização da imagem de capa"
                    className="h-full w-full object-cover"
                    onError={() => setErroImagem(true)}
                  />
                ) : (
                  <span className="px-4 text-center text-xs text-slate-600">
                    {erroImagem
                      ? "Não foi possível carregar esta imagem."
                      : imagem.trim()
                        ? "Informe uma URL HTTP ou HTTPS válida."
                        : "Cole uma URL acima para visualizar"}
                  </span>
                )}
              </div>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
