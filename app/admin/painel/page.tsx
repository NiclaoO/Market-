"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

// Painel de automação (Fase A): feeds, configuração de IA,
// prompts por categoria, autores por categoria e o switch Site Ativo.
// Todas as leituras/escritas passam por /api/admin/painel (servidor,
// com sessão) — o navegador nunca fala direto com o Supabase.

async function api(acao: string, dados: Record<string, unknown> = {}) {
  const r = await fetch("/api/admin/painel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ acao, ...dados }),
  });
  if (r.status === 401) {
    window.location.href = "/admin/login";
    throw new Error("Sessão expirada.");
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.ok) {
    throw new Error(data.erro || "Falha na operação.");
  }
  return data;
}

type ConfigPainel = {
  site_ativo: boolean;
  ia_provedor: string;
  ia_modelo: string;
  temperatura: number;
  tokens_max: number;
  palavras_min: number;
  intervalo_min: number;
  prompt_geral: string | null;
};

type FeedPainel = {
  id: string;
  nome: string;
  url: string;
  categoria: string;
  ativo: boolean;
};

type PromptPainel = { categoria: string; prompt: string };
type AutorPainel = { categoria: string; autor: string };
type ImagemPainel = { id: string; categoria: string; url: string };

const CATEGORIAS = [
  "Mercados",
  "Economia",
  "Política",
  "Tecnologia",
  "Cripto",
  "Mundo",
  "Empresas",
  "Investimentos",
  "Finanças Pessoais",
  "Geral",
];

const CONFIG_PADRAO: ConfigPainel = {
  site_ativo: true,
  ia_provedor: "gemini",
  ia_modelo: "gemini-3.5-flash-lite",
  temperatura: 0.6,
  tokens_max: 4096,
  palavras_min: 50,
  intervalo_min: 30,
  prompt_geral: null,
};

type Aba = "feeds" | "ia" | "prompts" | "autores" | "imagens";

export default function PainelAutomacao() {
  const [aba, setAba] = useState<Aba>("feeds");
  const [config, setConfig] = useState<ConfigPainel>(CONFIG_PADRAO);
  const [feeds, setFeeds] = useState<FeedPainel[]>([]);
  const [prompts, setPrompts] = useState<PromptPainel[]>([]);
  const [autores, setAutores] = useState<AutorPainel[]>([]);
  const [imagens, setImagens] = useState<ImagemPainel[]>([]);
  const [tabelasOk, setTabelasOk] = useState<boolean | null>(null);
  const [status, setStatus] = useState("");
  const [erro, setErro] = useState(false);
  const [carregando, setCarregando] = useState(true);

  // Novo feed
  const [novoNome, setNovoNome] = useState("");
  const [novoUrl, setNovoUrl] = useState("");
  const [novaCategoria, setNovaCategoria] = useState("Mercados");

  const carregarTudo = useCallback(async () => {
    setCarregando(true);
    try {
      const r = await fetch("/api/admin/painel");
      if (r.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) {
        if (data.tabelasOk === false) {
          setTabelasOk(false);
          return;
        }
        throw new Error(data.erro || "Falha ao carregar.");
      }
      setTabelasOk(true);
      if (data.config) setConfig(data.config as ConfigPainel);
      setFeeds((data.feeds ?? []) as FeedPainel[]);
      setPrompts((data.prompts ?? []) as PromptPainel[]);
      setAutores((data.autores ?? []) as AutorPainel[]);
      setImagens((data.imagens ?? []) as ImagemPainel[]);
    } catch (error) {
      console.error("Erro ao carregar o painel:", error);
      setErro(true);
      setStatus("Não foi possível carregar o painel.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregarTudo();
  }, [carregarTudo]);

  async function salvarConfig(prox: Partial<ConfigPainel>) {
    const atual = { ...config, ...prox };
    setConfig(atual);
    try {
      await api("salvar_config", { ...prox });
      setErro(false);
      setStatus("Configuração salva.");
    } catch (e) {
      setErro(true);
      setStatus(`Erro: ${e instanceof Error ? e.message : "falha"}`);
    }
  }

  async function alternarSiteAtivo() {
    await salvarConfig({ site_ativo: !config.site_ativo });
  }

  async function adicionarFeed(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    try {
      await api("adicionar_feed", {
        nome: novoNome,
        url: novoUrl,
        categoria: novaCategoria,
      });
      setNovoNome("");
      setNovoUrl("");
      setErro(false);
      setStatus("Feed adicionado.");
      void carregarTudo();
    } catch (e) {
      setErro(true);
      setStatus(
        `Erro ao adicionar feed: ${e instanceof Error ? e.message : "falha"}`,
      );
    }
  }

  async function alternarFeed(feed: FeedPainel) {
    try {
      await api("alternar_feed", { id: feed.id, ativo: !feed.ativo });
      void carregarTudo();
    } catch (e) {
      setErro(true);
      setStatus(e instanceof Error ? e.message : "Falha ao atualizar feed.");
    }
  }

  async function removerFeed(feed: FeedPainel) {
    if (!confirm(`Remover o feed "${feed.nome}"?`)) return;
    try {
      await api("remover_feed", { id: feed.id });
      void carregarTudo();
    } catch (e) {
      setErro(true);
      setStatus(e instanceof Error ? e.message : "Falha ao remover feed.");
    }
  }

  async function salvarPrompt(categoria: string, texto: string) {
    try {
      await api("salvar_prompt", { categoria, prompt: texto });
      // atualiza o estado local pra aba não reabrir com valor antigo
      setPrompts((atual) => {
        const existe = atual.some((p) => p.categoria === categoria);
        return existe
          ? atual.map((p) => (p.categoria === categoria ? { ...p, prompt: texto } : p))
          : [...atual, { categoria, prompt: texto }];
      });
      setErro(false);
      setStatus(`Prompt de ${categoria} salvo.`);
      return true;
    } catch (e) {
      setErro(true);
      setStatus(e instanceof Error ? e.message : "Falha ao salvar prompt.");
      return false;
    }
  }

  async function salvarAutor(categoria: string, texto: string) {
    try {
      await api("salvar_autor", { categoria, autor: texto });
      setAutores((atual) => {
        const existe = atual.some((a) => a.categoria === categoria);
        return existe
          ? atual.map((a) => (a.categoria === categoria ? { ...a, autor: texto } : a))
          : [...atual, { categoria, autor: texto }];
      });
      setErro(false);
      setStatus(`Autor de ${categoria} salvo.`);
      return true;
    } catch (e) {
      setErro(true);
      setStatus(e instanceof Error ? e.message : "Falha ao salvar autor.");
      return false;
    }
  }

  async function adicionarImagem(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const dados = new FormData(formulario);
    const url = String(dados.get("url") ?? "").trim();
    const categoria = String(dados.get("categoria") ?? "Geral");
    try {
      new URL(url);
    } catch {
      setErro(true);
      setStatus("Informe uma URL válida para a imagem.");
      return;
    }
    try {
      await api("adicionar_imagem", { categoria, url });
      setErro(false);
      setStatus("Imagem adicionada ao pool.");
      formulario.reset();
      void carregarTudo();
    } catch (e) {
      setErro(true);
      setStatus(
        `Erro ao adicionar imagem: ${e instanceof Error ? e.message : "falha"}`,
      );
    }
  }

  async function removerImagem(imagem: ImagemPainel) {
    if (!confirm("Remover esta imagem do pool?")) return;
    try {
      await api("remover_imagem", { id: imagem.id });
      void carregarTudo();
    } catch (e) {
      setErro(true);
      setStatus(e instanceof Error ? e.message : "Falha ao remover imagem.");
    }
  }

  if (carregando) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#070b14] text-slate-400">
        Carregando painel...
      </main>
    );
  }

  if (tabelasOk === false) {
    return (
      <main className="mx-auto max-w-2xl bg-[#070b14] px-4 py-16 text-slate-100">
        <h1 className="text-2xl font-bold text-amber-400">Painel de Automação</h1>
        <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-200">
          As tabelas do painel ainda não existem no Supabase. Aplique a
          migration <code className="font-mono">20261230090000_painel_automacao.sql</code>{" "}
          no SQL Editor do Supabase e recarregue esta página.
        </div>
        <Link href="/admin/escrever" className="mt-6 inline-block text-amber-400 hover:underline">
          ← Voltar ao editor
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#070b14]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin/escrever"
              className="rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-400 transition hover:border-slate-700 hover:text-white"
            >
              ← Editor
            </Link>
            <h1 className="text-sm font-semibold text-amber-400">
              Painel de Automação
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={alternarSiteAtivo}
              className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
                config.site_ativo
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/25"
                  : "bg-red-500/15 text-red-400 border border-red-500/40 hover:bg-red-500/25"
              }`}
            >
              Site Ativo: {config.site_ativo ? "LIGADO" : "PAUSADO"}
            </button>
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/admin/logout", { method: "POST" });
                window.location.href = "/admin/login";
              }}
              className="rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-400 transition hover:border-slate-700 hover:text-white"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        {status && (
          <div
            role={erro ? "alert" : "status"}
            className={`mb-5 rounded-lg border px-4 py-3 text-sm font-medium ${
              erro
                ? "border-red-500/30 bg-red-500/10 text-red-400"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
            }`}
          >
            {status}
          </div>
        )}

        <nav className="mb-6 flex flex-wrap gap-2">
          {(
            [
              ["feeds", "Feeds"],
              ["ia", "Configurações de IA"],
              ["prompts", "Prompts por categoria"],
              ["autores", "Autores"],
              ["imagens", "Imagens"],
            ] as [Aba, string][]
          ).map(([id, rotulo]) => (
            <button
              key={id}
              type="button"
              onClick={() => setAba(id)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                aba === id
                  ? "bg-amber-400 text-slate-950"
                  : "border border-slate-800 text-slate-400 hover:border-slate-700 hover:text-white"
              }`}
            >
              {rotulo}
            </button>
          ))}
        </nav>

        {aba === "feeds" && (
          <section className="space-y-6">
            <form
              onSubmit={adicionarFeed}
              className="rounded-xl border border-slate-800 bg-[#0d1321] p-5"
            >
              <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
                Adicionar feed RSS
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={novoNome}
                  onChange={(e) => setNovoNome(e.target.value)}
                  placeholder="Nome (ex.: Investing.com)"
                  required
                  className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
                <select
                  value={novaCategoria}
                  onChange={(e) => setNovaCategoria(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                >
                  {CATEGORIAS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  value={novoUrl}
                  onChange={(e) => setNovoUrl(e.target.value)}
                  placeholder="https://exemplo.com/feed.xml"
                  type="url"
                  required
                  className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400 sm:col-span-2"
                />
              </div>
              <button
                type="submit"
                className="mt-4 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
              >
                Adicionar feed
              </button>
            </form>

            <div className="rounded-xl border border-slate-800 bg-[#0d1321] p-5">
              <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
                Feeds ativos ({feeds.filter((f) => f.ativo).length})
              </h2>
              {feeds.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Nenhum feed cadastrado — o painel usa os feeds padrão.
                </p>
              ) : (
                <ul className="divide-y divide-slate-800">
                  {feeds.map((feed) => (
                    <li
                      key={feed.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {feed.nome}{" "}
                          <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-400">
                            {feed.categoria}
                          </span>
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {feed.url}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => alternarFeed(feed)}
                          className={`rounded px-3 py-1.5 text-xs font-bold ${
                            feed.ativo
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          {feed.ativo ? "Ativo" : "Pausado"}
                        </button>
                        <button
                          type="button"
                          onClick={() => removerFeed(feed)}
                          className="rounded bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-400"
                        >
                          Remover
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {aba === "ia" && (
          <section className="rounded-xl border border-slate-800 bg-[#0d1321] p-5">
            <h2 className="mb-5 text-xs font-bold uppercase tracking-wider text-slate-400">
              Provedor e parâmetros da IA
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1.5 block text-slate-400">Provedor</span>
                <select
                  value={config.ia_provedor}
                  onChange={(e) => void salvarConfig({ ia_provedor: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-white outline-none focus:border-amber-400"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="openai" disabled>
                    OpenAI (em breve)
                  </option>
                  <option value="anthropic" disabled>
                    Anthropic (em breve)
                  </option>
                </select>
              </label>

              <label className="block text-sm">
                <span className="mb-1.5 block text-slate-400">Modelo</span>
                <input
                  value={config.ia_modelo}
                  onChange={(e) => setConfig({ ...config, ia_modelo: e.target.value })}
                  onBlur={(e) => void salvarConfig({ ia_modelo: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-white outline-none focus:border-amber-400"
                />
              </label>

              <label className="block text-sm">
                <span className="mb-1.5 block text-slate-400">
                  Temperatura (0 conservador — 2 criativo): {config.temperatura}
                </span>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={config.temperatura}
                  onChange={(e) =>
                    setConfig({ ...config, temperatura: Number(e.target.value) })
                  }
                  onMouseUp={(e) =>
                    void salvarConfig({ temperatura: Number(e.currentTarget.value) })
                  }
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="block text-sm">
                <span className="mb-1.5 block text-slate-400">Tokens máximos</span>
                <input
                  type="number"
                  min={256}
                  max={32000}
                  value={config.tokens_max}
                  onChange={(e) =>
                    setConfig({ ...config, tokens_max: Number(e.target.value) })
                  }
                  onBlur={(e) => void salvarConfig({ tokens_max: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-white outline-none focus:border-amber-400"
                />
              </label>

              <label className="block text-sm">
                <span className="mb-1.5 block text-slate-400">Palavras mínimas</span>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={config.palavras_min}
                  onChange={(e) =>
                    setConfig({ ...config, palavras_min: Number(e.target.value) })
                  }
                  onBlur={(e) => void salvarConfig({ palavras_min: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-white outline-none focus:border-amber-400"
                />
              </label>

              <label className="block text-sm">
                <span className="mb-1.5 block text-slate-400">
                  Intervalo de verificação (min)
                </span>
                <input
                  type="number"
                  min={5}
                  max={1440}
                  value={config.intervalo_min}
                  onChange={(e) =>
                    setConfig({ ...config, intervalo_min: Number(e.target.value) })
                  }
                  onBlur={(e) =>
                    void salvarConfig({ intervalo_min: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-white outline-none focus:border-amber-400"
                />
              </label>
            </div>

            <label className="mt-5 block text-sm">
              <span className="mb-1.5 block text-slate-400">
                Prompt geral (instruções para todos os artigos)
              </span>
              <textarea
                rows={5}
                value={config.prompt_geral ?? ""}
                onChange={(e) =>
                  setConfig({ ...config, prompt_geral: e.target.value || null })
                }
                onBlur={(e) =>
                  void salvarConfig({ prompt_geral: e.target.value || null })
                }
                placeholder="Ex.: Escreva em português do Brasil, tom analítico, sem sensacionalismo..."
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
            </label>
          </section>
        )}

        {aba === "prompts" && (
          <section className="space-y-4">
            <p className="text-sm text-slate-500">
              Instruções específicas por editoria. Deixe vazio para usar o prompt
              padrão do sistema.
            </p>
            {CATEGORIAS.map((categoria) => {
              const existente =
                prompts.find((p) => p.categoria === categoria)?.prompt ?? "";
              return (
                <PromptEditor
                  key={categoria}
                  rotulo={categoria}
                  valorPadrao={existente}
                  onSalvar={(texto) => salvarPrompt(categoria, texto)}
                />
              );
            })}
          </section>
        )}

        {aba === "autores" && (
          <section className="space-y-4">
            <p className="text-sm text-slate-500">
              Autor responsável por cada editoria — aparece no artigo publicado
              pelo cron.
            </p>
            {CATEGORIAS.map((categoria) => {
              const existente =
                autores.find((a) => a.categoria === categoria)?.autor ?? "";
              return (
                <PromptEditor
                  key={categoria}
                  rotulo={categoria}
                  valorPadrao={existente}
                  placeholder="Nome do autor"
                  onSalvar={(texto) => salvarAutor(categoria, texto)}
                />
              );
            })}
          </section>
        )}

        {aba === "imagens" && (
          <section className="space-y-6">
            <p className="text-sm text-slate-500">
              Pool de imagens: quando um feed não traz imagem, o painel usa uma
              aleatória da categoria com o crédito &quot;Imagem
              ilustrativa&quot;.
            </p>

            <form
              onSubmit={adicionarImagem}
              className="rounded-xl border border-slate-800 bg-[#0d1321] p-5"
            >
              <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
                Adicionar imagem ao pool
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  name="url"
                  type="url"
                  required
                  placeholder="https://exemplo.com/imagem.jpg"
                  className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400 sm:col-span-2"
                />
                <select
                  name="categoria"
                  defaultValue="Geral"
                  className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                >
                  {CATEGORIAS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
                >
                  Adicionar
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-slate-800 bg-[#0d1321] p-5">
              <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
                Imagens no pool ({imagens.length})
              </h2>
              {imagens.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Pool vazio — itens sem imagem continuam sendo descartados.
                </p>
              ) : (
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {imagens.map((imagem) => (
                    <li
                      key={imagem.id}
                      className="overflow-hidden rounded-lg border border-slate-800"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imagem.url}
                        alt={`Imagem ${imagem.categoria}`}
                        className="h-24 w-full object-cover"
                      />
                      <div className="flex items-center justify-between gap-1 p-2">
                        <span className="truncate text-[10px] font-bold uppercase text-slate-400">
                          {imagem.categoria}
                        </span>
                        <button
                          type="button"
                          onClick={() => removerImagem(imagem)}
                          className="shrink-0 rounded bg-red-500/15 px-2 py-1 text-[10px] font-bold text-red-400"
                        >
                          X
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function PromptEditor({
  rotulo,
  valorPadrao,
  placeholder,
  onSalvar,
}: {
  rotulo: string;
  valorPadrao: string;
  placeholder?: string;
  onSalvar: (texto: string) => boolean | Promise<boolean>;
}) {
  const [texto, setTexto] = useState(valorPadrao);
  const [salvo, setSalvo] = useState(false);

  // sincroniza quando o valor externo chega/muda (ex.: recarregar o painel)
  useEffect(() => {
    setTexto(valorPadrao);
  }, [valorPadrao]);

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1321] p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
          {rotulo}
        </span>
        <button
          type="button"
          onClick={async () => {
            const ok = await onSalvar(texto);
            if (ok) {
              setSalvo(true);
              setTimeout(() => setSalvo(false), 2000);
            }
          }}
          className="rounded bg-slate-800 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-700"
        >
          {salvo ? "Salvo ✓" : "Salvar"}
        </button>
      </div>
      <textarea
        rows={3}
        value={texto}
        placeholder={placeholder ?? "Deixe vazio para usar o prompt padrão."}
        onChange={(e) => setTexto(e.target.value)}
        className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
      />
    </div>
  );
}
