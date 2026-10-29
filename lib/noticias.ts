const IMAGEM_PADRAO =
  "https://via.placeholder.com/400x250?text=Sem+Imagem";

function extrairUrlImagem(conteudo?: string | null): string | null {
  if (!conteudo) return null;

  const tagImagem = conteudo.match(/<img\b[^>]*>/i)?.[0];
  const url = tagImagem
    ? tagImagem.match(
        /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,
      )
    : null;
  const candidata = (url?.[1] ?? url?.[2] ?? url?.[3] ?? conteudo)
    .replace(/&amp;/gi, "&")
    .trim();

  try {
    const imagemUrl = new URL(candidata);
    return imagemUrl.protocol === "https:" || imagemUrl.protocol === "http:"
      ? imagemUrl.toString()
      : null;
  } catch {
    return null;
  }
}

export function extrairImagem(
  ...campos: Array<string | null | undefined>
): string {
  for (const campo of campos) {
    const imagem = extrairUrlImagem(campo);
    if (imagem) return imagem;
  }

  return IMAGEM_PADRAO;
}
