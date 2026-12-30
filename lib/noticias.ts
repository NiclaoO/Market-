const IMAGEM_PADRAO =
  "https://via.placeholder.com/800x400?text=Sem+Imagem";

function atributoImagem(tagImagem: string, nome: string): string | null {
  const atributo = tagImagem.match(
    new RegExp(`\\b${nome}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );
  return atributo?.[1] ?? atributo?.[2] ?? atributo?.[3] ?? null;
}

function extrairUrlImagem(
  conteudo?: string | null,
  somenteOriginal = false,
): string | null {
  if (!conteudo) return null;

  const tagImagem = conteudo.match(/<img\b[^>]*>/i)?.[0];
  const imagemOriginal =
    tagImagem ? atributoImagem(tagImagem, "data-orig-file") : null;
  if (somenteOriginal && !imagemOriginal) return null;

  const candidata = imagemOriginal ??
    (tagImagem ? atributoImagem(tagImagem, "src") : null) ??
    conteudo;
  const urlLimpa = candidata
    .replace(/&amp;/gi, "&")
    .trim();

  try {
    const imagemUrl = new URL(urlLimpa);
    if (imagemUrl.protocol !== "https:" && imagemUrl.protocol !== "http:") {
      return null;
    }

    const parametrosAssinados = [...imagemUrl.searchParams.keys()].some(
      (parametro) =>
        /^(signature|sig|token|expires|key|policy|x-amz-|x-goog-)/i.test(
          parametro,
        ),
    );
    if (
      !imagemOriginal &&
      imagemUrl.searchParams.has("fit") &&
      !parametrosAssinados
    ) {
      imagemUrl.search = "";
    }

    return imagemUrl.toString();
  } catch {
    return null;
  }
}

export function extrairImagem(
  ...campos: Array<string | null | undefined>
): string {
  for (const campo of campos) {
    const imagemOriginal = extrairUrlImagem(campo, true);
    if (imagemOriginal) return imagemOriginal;
  }

  for (const campo of campos) {
    const imagem = extrairUrlImagem(campo);
    if (imagem) return imagem;
  }

  return IMAGEM_PADRAO;
}

export function imagemDisponivel(
  ...campos: Array<string | null | undefined>
): boolean {
  const imagem = extrairImagem(...campos);
  return (
    imagem !== IMAGEM_PADRAO &&
    !/placehold\.co|placeholder\.com/i.test(imagem)
  );
}

export function normalizarTexto(texto: string): string {
  return texto
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

const PADRAO_CRIPTO =
  /\b(bitcoin|btc|ethereum|eth|crypto|cripto|token|defi|nft|blockchain|solana|ripple|xrp|stablecoin|coinbase|binance|wallet|satoshi|dogecoin|doge|litecoin|etf)\b/i;

const PADRAO_TECNOLOGIA =
  /\b(openai|chatgpt|gpt|claude|anthropic|google|ai|llm|agents?|nvidia|chips?|deepseek|haiku|mistral|artificial intelligence|apple|microsoft)\b/i;

// Classifica itens do feed do CryptoSlate por palavra-chave no título,
// em vez de assumir "Cripto" para tudo (notícias de IA, por exemplo,
// são de tecnologia e não de cripto).
export function categoriaCryptoSlate(
  titulo: string,
): "Cripto" | "Tecnologia" {
  if (PADRAO_CRIPTO.test(titulo)) return "Cripto";
  if (PADRAO_TECNOLOGIA.test(titulo)) return "Tecnologia";
  return "Cripto";
}
