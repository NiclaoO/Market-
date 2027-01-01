import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { exigirSessao } from "../../../../lib/admin-auth";

// Todas as leituras/escritas do painel passam por aqui.
// Usa a service_role key (nunca exposta ao browser) — a anon key
// vira somente-leitura quando o RLS for travado.

function clienteAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !serviceKey) {
    throw new Error("Supabase não configurado no servidor.");
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false },
  });
}

function erro(message: string, status = 500) {
  return NextResponse.json({ ok: false, erro: message }, { status });
}

// GET → carrega tudo que o painel exibe.
export async function GET(request: Request) {
  const negado = exigirSessao(request);
  if (negado) return negado;

  const supabase = clienteAdmin();

  const { data: linhaConfig, error: erroConfig } = await supabase
    .from("painel_config")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (erroConfig && erroConfig.code === "42P01") {
    return NextResponse.json({ ok: false, tabelasOk: false });
  }
  if (erroConfig) return erro(erroConfig.message);

  const [feedsRes, promptsRes, autoresRes, imagensRes] = await Promise.all([
    supabase
      .from("painel_feeds")
      .select("*")
      .order("criado_em", { ascending: true }),
    supabase.from("painel_prompts").select("*"),
    supabase.from("painel_autores").select("*"),
    supabase
      .from("painel_imagens")
      .select("*")
      .order("criado_em", { ascending: true }),
  ]);
  if (feedsRes.error) return erro(feedsRes.error.message);

  return NextResponse.json({
    ok: true,
    tabelasOk: true,
    config: linhaConfig ?? null,
    feeds: feedsRes.data ?? [],
    prompts: promptsRes.data ?? [],
    autores: autoresRes.data ?? [],
    imagens: imagensRes.data ?? [],
  });
}

// POST → uma ação de escrita por chamada.
type Corpo = {
  acao?: string;
  [chave: string]: unknown;
};

export async function POST(request: Request) {
  const negado = exigirSessao(request);
  if (negado) return negado;

  let corpo: Corpo;
  try {
    corpo = await request.json();
  } catch {
    return erro("Requisição inválida.", 400);
  }

  const { acao } = corpo;
  const supabase = clienteAdmin();
  const agora = new Date().toISOString();
  const texto = (v: unknown) => String(v ?? "").trim();

  switch (acao) {
    case "salvar_config": {
      const permitidos = [
        "site_ativo",
        "ia_provedor",
        "ia_modelo",
        "temperatura",
        "tokens_max",
        "palavras_min",
        "intervalo_min",
        "prompt_geral",
      ] as const;
      const dados: Record<string, unknown> = { id: 1, atualizado_em: agora };
      for (const chave of permitidos) {
        if (chave in corpo) dados[chave] = corpo[chave];
      }
      const { error } = await supabase.from("painel_config").upsert(dados);
      return error
        ? erro(error.message)
        : NextResponse.json({ ok: true });
    }

    case "adicionar_feed": {
      const nome = texto(corpo.nome);
      // remove espaços/tabs/controles colados na colagem (ex. "url\tCategoria")
      const url = texto(corpo.url).replace(/[\x00-\x20]+/g, "");
      const categoria = texto(corpo.categoria) || "Geral";
      if (!nome || !url) return erro("Nome e URL são obrigatórios.", 400);
      try {
        new URL(url);
      } catch {
        return erro("URL inválida.", 400);
      }
      const { error } = await supabase
        .from("painel_feeds")
        .insert({ nome, url, categoria, ativo: true });
      return error ? erro(error.message) : NextResponse.json({ ok: true });
    }

    case "alternar_feed": {
      const id = texto(corpo.id);
      if (!id) return erro("Feed sem id.", 400);
      const { error } = await supabase
        .from("painel_feeds")
        .update({ ativo: Boolean(corpo.ativo) })
        .eq("id", id);
      return error ? erro(error.message) : NextResponse.json({ ok: true });
    }

    case "remover_feed": {
      const id = texto(corpo.id);
      if (!id) return erro("Feed sem id.", 400);
      const { error } = await supabase
        .from("painel_feeds")
        .delete()
        .eq("id", id);
      return error ? erro(error.message) : NextResponse.json({ ok: true });
    }

    case "salvar_prompt": {
      const categoria = texto(corpo.categoria);
      if (!categoria) return erro("Categoria obrigatória.", 400);
      const { error } = await supabase.from("painel_prompts").upsert({
        categoria,
        prompt: texto(corpo.prompt),
        atualizado_em: agora,
      });
      return error ? erro(error.message) : NextResponse.json({ ok: true });
    }

    case "salvar_autor": {
      const categoria = texto(corpo.categoria);
      if (!categoria) return erro("Categoria obrigatória.", 400);
      const { error } = await supabase.from("painel_autores").upsert({
        categoria,
        autor: texto(corpo.autor),
        atualizado_em: agora,
      });
      return error ? erro(error.message) : NextResponse.json({ ok: true });
    }

    case "adicionar_imagem": {
      const categoria = texto(corpo.categoria) || "Geral";
      const url = texto(corpo.url);
      try {
        new URL(url);
      } catch {
        return erro("Informe uma URL válida para a imagem.", 400);
      }
      const { error } = await supabase
        .from("painel_imagens")
        .insert({ categoria, url });
      return error ? erro(error.message) : NextResponse.json({ ok: true });
    }

    case "remover_imagem": {
      const id = texto(corpo.id);
      if (!id) return erro("Imagem sem id.", 400);
      const { error } = await supabase
        .from("painel_imagens")
        .delete()
        .eq("id", id);
      return error ? erro(error.message) : NextResponse.json({ ok: true });
    }

    default:
      return erro("Ação desconhecida.", 400);
  }
}
