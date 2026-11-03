import { createClient } from "@supabase/supabase-js";
import Parser from "rss-parser";
import translate from "translate";
import { extrairImagem, imagemDisponivel } from "../../../lib/noticias";

type ItemRSS = Parser.Item & {
  "content:encoded"?: string;
  description?: string;
  mediaContent?: {
    $?: {
      url?: string;
    };
  };
};

type NoticiaBanco = {
  titulo: string;
  link_original: string;
  imagem: string;
  categoria: "Mercados" | "Cripto";
};

const parser = new Parser<Record<string, unknown>, ItemRSS>({
  timeout: 10000,
  headers: {
    "User-Agent": "Mozilla/5.0",
    Accept: "application/rss+xml, application/xml, text/xml",
  },
  customFields: {
    item: [
      "content:encoded",
      "description",
      "enclosure",
      ["media:content", "mediaContent"],
    ],
  },
});

translate.engine = "google";

async function buscarFeed(
  nome: string,
  url: string,
): Promise<{ items: ItemRSS[]; sucesso: boolean }> {
  try {
    const feed = await parser.parseURL(url);
    return { items: feed.items, sucesso: true };
  } catch (error) {
    console.error(`Erro ao buscar feed ${nome}:`, error);
    return { items: [], sucesso: false };
  }
}

function extrairLink(item: ItemRSS): string | null {
  const valor = item.link ?? item.guid;
  if (!valor) return null;

  try {
    const link = new URL(valor);
    return link.protocol === "https:" || link.protocol === "http:"
      ? link.toString()
      : null;
  } catch {
    return null;
  }
}

function imagemDoFeed(item: ItemRSS): string {
  return extrairImagem(
    item.mediaContent?.$?.url,
    item.enclosure?.url,
    item["content:encoded"],
    item.content,
    item.description,
    item.summary,
  );
}

async function formatarNoticia(
  item: ItemRSS,
  categoria: NoticiaBanco["categoria"],
): Promise<NoticiaBanco | null> {
  const tituloOriginal = item.title?.trim();
  const linkOriginal = extrairLink(item);
  const imagem = imagemDoFeed(item);

  if (!tituloOriginal || !linkOriginal || !imagemDisponivel(imagem)) {
    return null;
  }

  let titulo = tituloOriginal;
  if (categoria === "Cripto") {
    try {
      titulo = await translate(tituloOriginal, { to: "pt" });
    } catch (error) {
      console.error("Erro ao traduzir título CryptoSlate:", error);
    }
  }

  return {
    titulo,
    link_original: linkOriginal,
    imagem,
    categoria,
  };
}

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return Response.json(
      { erro: "Configure CRON_SECRET no ambiente do servidor." },
      { status: 503 },
    );
  }

  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return Response.json({ erro: "Não autorizado." }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return Response.json(
      {
        erro:
          "Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      },
      { status: 503 },
    );
  }

  const [infomoney, cryptoslate] = await Promise.all([
    buscarFeed(
      "InfoMoney Mercados",
      "https://www.infomoney.com.br/mercados/feed/",
    ),
    buscarFeed("CryptoSlate", "https://cryptoslate.com/feed/"),
  ]);

  if (!infomoney.sucesso && !cryptoslate.sucesso) {
    return Response.json(
      { erro: "Não foi possível carregar notícias das fontes externas." },
      { status: 502 },
    );
  }

  const noticias = (
    await Promise.all([
      ...infomoney.items
        .slice(0, 10)
        .map((item) => formatarNoticia(item, "Mercados")),
      ...cryptoslate.items
        .slice(0, 10)
        .map((item) => formatarNoticia(item, "Cripto")),
    ])
  ).filter((noticia) => noticia !== null);

  if (noticias.length === 0) {
    return Response.json({
      success: true,
      encontradas: 0,
      gravadas: 0,
    });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  const { data, error } = await supabase
    .from("noticias")
    .upsert(noticias, {
      onConflict: "link_original",
      ignoreDuplicates: true,
    })
    .select("link_original");

  if (error) {
    console.error("Erro ao salvar notícias no Supabase:", error);
    return Response.json(
      {
        erro:
          error.code === "PGRST204" || error.code === "42P10"
            ? "Aplique a migration que adiciona link_original à tabela noticias."
            : error.message,
      },
      { status: 500 },
    );
  }

  return Response.json({
    success: true,
    encontradas: noticias.length,
    gravadas: data?.length ?? 0,
    fontesComErro: [
      ...(!infomoney.sucesso ? ["InfoMoney"] : []),
      ...(!cryptoslate.sucesso ? ["CryptoSlate"] : []),
    ],
  });
}
