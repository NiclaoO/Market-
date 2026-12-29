import Parser from "rss-parser";
import { extrairImagem, imagemDisponivel } from "../../../lib/noticias";

// atualiza os feeds no máximo a cada 3 min; entre isso, serve o cache
export const revalidate = 180;

type CategoriaNoticia =
  | "Mercados"
  | "Política"
  | "Economia"
  | "Tecnologia"
  | "Cripto"
  | "Mundo";

type ItemRSS = Parser.Item & {
  "content:encoded"?: string;
  description?: string;
  mediaContent?: {
    $?: {
      url?: string;
    };
  };
};

type NoticiaRSS = {
  id: string;
  titulo: string;
  link: string;
  imagem: string;
  categoria: CategoriaNoticia;
  data: string | null;
};

const parser = new Parser<Record<string, unknown>, ItemRSS>({
  timeout: 10000,
  headers: {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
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

function formatarNoticia(
  item: ItemRSS,
  categoria: CategoriaNoticia,
): NoticiaRSS | null {
  const titulo = item.title?.trim();
  if (!titulo || !item.link) return null;

  let link: URL;
  try {
    link = new URL(item.link);
  } catch {
    return null;
  }

  if (link.protocol !== "https:" && link.protocol !== "http:") return null;

  const data = Date.parse(item.isoDate ?? item.pubDate ?? "");

  return {
    id: `${categoria}-${item.guid ?? link.toString()}`,
    titulo,
    link: link.toString(),
    imagem: extrairImagem(
      item.mediaContent?.$?.url,
      item.enclosure?.url,
      item["content:encoded"],
      item.content,
      item.description,
      item.summary,
      "https://placehold.co/600x400/1e293b/ffffff?text=Sem+Imagem",
    ),
    categoria,
    data: Number.isNaN(data) ? null : new Date(data).toISOString(),
  };
}

type ResultadoFeed = {
  items: ItemRSS[];
  sucesso: boolean;
};

async function buscarInfoMoney(): Promise<ResultadoFeed> {
  try {
    const feed = await parser.parseURL(
      "https://www.infomoney.com.br/mercados/feed/",
    );
    if (feed.items.length > 0) {
      return { items: feed.items, sucesso: true };
    }
  } catch (error) {
    console.error("Erro InfoMoney Mercados:", error);
  }

  try {
    const feed = await parser.parseURL("https://www.infomoney.com.br/feed/");
    const items = feed.items.filter((item) =>
      item.categories?.some(
        (categoria) => categoria.toLowerCase() === "mercados",
      ),
    );
    return { items, sucesso: true };
  } catch (error) {
    console.error("Erro InfoMoney:", error);
    return { items: [], sucesso: false };
  }
}

async function buscarCryptoSlate(): Promise<ResultadoFeed> {
  try {
    const feed = await parser.parseURL("https://cryptoslate.com/feed/");
    return { items: feed.items, sucesso: true };
  } catch (error) {
    console.error("Erro CryptoSlate:", error);
    return { items: [], sucesso: false };
  }
}

async function buscarG1(
  categoria: Exclude<CategoriaNoticia, "Mercados" | "Cripto">,
): Promise<{
  categoria: Exclude<CategoriaNoticia, "Mercados" | "Cripto">;
  resultado: ResultadoFeed;
}> {
  const editoria = {
    Política: "politica",
    Economia: "economia",
    Tecnologia: "tecnologia",
    Mundo: "mundo",
  }[categoria];

  try {
    const resposta = await fetch(`https://g1.globo.com/rss/g1/${editoria}/`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "application/rss+xml, application/xml, text/xml",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!resposta.ok) {
      throw new Error(`G1 respondeu com status ${resposta.status}.`);
    }

    const feed = await parser.parseString(await resposta.text());
    return {
      categoria,
      resultado: { items: feed.items, sucesso: true },
    };
  } catch (error) {
    console.error(`Erro G1 (${categoria}):`, error);
    return { categoria, resultado: { items: [], sucesso: false } };
  }
}

export async function GET() {
  const [infomoney, cryptoslate, ...feedsCategoria] = await Promise.all([
    buscarInfoMoney(),
    buscarCryptoSlate(),
    buscarG1("Política"),
    buscarG1("Economia"),
    buscarG1("Tecnologia"),
    buscarG1("Mundo"),
  ]);

  if (
    !infomoney.sucesso &&
    !cryptoslate.sucesso &&
    feedsCategoria.every(({ resultado }) => !resultado.sucesso)
  ) {
    return Response.json(
      { error: "Não foi possível carregar notícias das fontes externas." },
      { status: 502 },
    );
  }

  const noticias = [
    ...infomoney.items
      .map((item) => formatarNoticia(item, "Mercados"))
      .filter((item) => item !== null && imagemDisponivel(item.imagem))
      .slice(0, 10),
    ...cryptoslate.items
      .map((item) => formatarNoticia(item, "Cripto"))
      .filter((item) => item !== null && imagemDisponivel(item.imagem))
      .slice(0, 10),
    ...feedsCategoria.flatMap(({ categoria, resultado }) =>
      resultado.items
        .map((item) => formatarNoticia(item, categoria))
        .filter(
          (item) => item !== null && imagemDisponivel(item.imagem),
        )
        .slice(0, 10),
    ),
  ]
    .sort((a, b) => {
      const dataA = a.data ? Date.parse(a.data) : 0;
      const dataB = b.data ? Date.parse(b.data) : 0;
      return dataB - dataA;
    })
    .slice(0, 60);

  return Response.json(
    { noticias },
    {
      headers: {
        "Cache-Control":
          "public, max-age=60, s-maxage=180, stale-while-revalidate=600",
      },
    },
  );
}
