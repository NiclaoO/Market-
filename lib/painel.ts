import type { SupabaseClient } from "@supabase/supabase-js";

// Tipos e carregamento da configuração do painel de automação.
// Tudo aqui degrada com segurança: se as tabelas ainda não existem
// (migration não aplicada), cai nos padrões atuais do projeto.

export type ConfigPainel = {
  siteAtivo: boolean;
  iaProvedor: string;
  iaModelo: string;
  temperatura: number;
  tokensMax: number;
  palavrasMin: number;
  intervaloMin: number;
  promptGeral: string | null;
};

export type FeedPainel = {
  id: string;
  nome: string;
  url: string;
  categoria: string;
  ativo: boolean;
};

export type Painel = {
  config: ConfigPainel;
  feeds: FeedPainel[];
  prompts: Record<string, string>;
  autores: Record<string, string>;
  imagens: Record<string, string[]>;
  tabelasExistentes: boolean;
};

export const CONFIG_PADRAO: ConfigPainel = {
  siteAtivo: true,
  iaProvedor: "gemini",
  iaModelo: "gemini-3.5-flash-lite",
  temperatura: 0.6,
  tokensMax: 4096,
  palavrasMin: 50,
  intervaloMin: 30,
  promptGeral: null,
};

export const FEEDS_PADRAO: FeedPainel[] = [
  {
    id: "padrao-infomoney",
    nome: "InfoMoney Mercados",
    url: "https://www.infomoney.com.br/mercados/feed/",
    categoria: "Mercados",
    ativo: true,
  },
  {
    id: "padrao-cryptoslate",
    nome: "CryptoSlate",
    url: "https://cryptoslate.com/feed/",
    categoria: "Cripto",
    ativo: true,
  },
];

function isErroTabelaAusente(codigo: string | undefined): boolean {
  // 42P01 = tabela não existe; PGRST206/205 = tabela ausente no schema
  return codigo === "42P01" || codigo === "PGRST206" || codigo === "PGRST205";
}

export async function carregarPainel(
  supabase: SupabaseClient,
): Promise<Painel> {
  const config = { ...CONFIG_PADRAO };
  let feeds: FeedPainel[] = [];
  const prompts: Record<string, string> = {};
  const autores: Record<string, string> = {};
  const imagens: Record<string, string[]> = {};
  let tabelasExistentes = true;

  const { data: linhaConfig, error: erroConfig } = await supabase
    .from("painel_config")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (erroConfig) {
    if (isErroTabelaAusente(erroConfig.code)) {
      tabelasExistentes = false;
    } else {
      console.warn("Painel: usando configuração padrão.", erroConfig.message);
    }
  } else if (linhaConfig) {
    config.siteAtivo = linhaConfig.site_ativo ?? config.siteAtivo;
    config.iaProvedor = linhaConfig.ia_provedor ?? config.iaProvedor;
    config.iaModelo = linhaConfig.ia_modelo ?? config.iaModelo;
    config.temperatura = Number(linhaConfig.temperatura ?? config.temperatura);
    config.tokensMax = Number(linhaConfig.tokens_max ?? config.tokensMax);
    config.palavrasMin = Number(linhaConfig.palavras_min ?? config.palavrasMin);
    config.intervaloMin = Number(linhaConfig.intervalo_min ?? config.intervaloMin);
    config.promptGeral = linhaConfig.prompt_geral ?? null;
  }

  const { data: linhasFeeds, error: erroFeeds } = await supabase
    .from("painel_feeds")
    .select("id, nome, url, categoria, ativo")
    .order("criado_em", { ascending: true });

  if (erroFeeds) {
    if (isErroTabelaAusente(erroFeeds.code)) {
      tabelasExistentes = false;
    } else {
      console.warn("Painel: usando feeds padrão.", erroFeeds.message);
    }
  } else {
    feeds = (linhasFeeds ?? []) as FeedPainel[];
  }

  const { data: linhasPrompts } = await supabase
    .from("painel_prompts")
    .select("categoria, prompt");
  for (const linha of linhasPrompts ?? []) {
    prompts[linha.categoria] = linha.prompt;
  }

  const { data: linhasAutores } = await supabase
    .from("painel_autores")
    .select("categoria, autor");
  for (const linha of linhasAutores ?? []) {
    autores[linha.categoria] = linha.autor;
  }

  const { data: linhasImagens } = await supabase
    .from("painel_imagens")
    .select("categoria, url");
  for (const linha of linhasImagens ?? []) {
    if (!imagens[linha.categoria]) imagens[linha.categoria] = [];
    imagens[linha.categoria].push(linha.url);
  }

  return {
    config,
    feeds: feeds.length > 0 ? feeds : FEEDS_PADRAO,
    prompts,
    autores,
    imagens,
    tabelasExistentes,
  };
}

// Escolhe uma imagem aleatória do pool da categoria (ou de "Geral"
// como reserva). Retorna null se não houver nenhuma.
export function imagemDoPool(
  imagens: Record<string, string[]>,
  categoria: string,
): string | null {
  const proprias = imagens[categoria] ?? [];
  const gerais = imagens["Geral"] ?? [];
  const opcoes = proprias.length > 0 ? proprias : gerais;
  if (opcoes.length === 0) return null;
  return opcoes[Math.floor(Math.random() * opcoes.length)];
}
