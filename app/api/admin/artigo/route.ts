import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { exigirSessao } from "../../../../lib/admin-auth";

// Publicação de artigo manual (editor /admin/escrever).
// Só com sessão válida e service key — a anon key não escreve mais.

export async function POST(request: Request) {
  const negado = exigirSessao(request);
  if (negado) return negado;

  let corpo: {
    titulo?: unknown;
    imagem?: unknown;
    categoria?: unknown;
    texto_completo?: unknown;
  };
  try {
    corpo = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, erro: "Requisição inválida." },
      { status: 400 },
    );
  }

  const titulo = String(corpo.titulo ?? "").trim();
  const imagem = String(corpo.imagem ?? "").trim();
  const categoria = String(corpo.categoria ?? "Geral").trim() || "Geral";
  const textoCompleto = String(corpo.texto_completo ?? "").trim();

  if (!titulo || !textoCompleto) {
    return NextResponse.json(
      { ok: false, erro: "Título e conteúdo são obrigatórios." },
      { status: 400 },
    );
  }
  if (imagem && !/^https?:\/\//i.test(imagem)) {
    return NextResponse.json(
      { ok: false, erro: "Imagem deve ser URL HTTP(S) válida." },
      { status: 400 },
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) {
    return NextResponse.json(
      { ok: false, erro: "SUPABASE_SERVICE_ROLE_KEY não configurada." },
      { status: 500 },
    );
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false },
  });

  const { data, error } = await supabase
    .from("noticias")
    .insert({
      titulo,
      imagem:
        imagem ||
        "https://placehold.co/800x500/1e293b/ffffff?text=Exclusivo",
      categoria,
      link_original: null,
      texto_completo: textoCompleto,
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json(
      { ok: false, erro: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, id: data.id });
}
