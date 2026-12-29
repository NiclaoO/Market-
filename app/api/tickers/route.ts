// cache do ISR: resposta servida por 5 min, atualizada em segundo plano
export const revalidate = 300;

export async function GET() {
  try {
    const resposta = await fetch("https://brapi.dev/api/v2/tickers");

    if (!resposta.ok) {
      return Response.json(
        { error: "Não foi possível carregar os tickers da Brapi." },
        { status: resposta.status },
      );
    }

    return Response.json(await resposta.json(), {
      headers: {
        "Cache-Control":
          "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("Erro ao buscar tickers na Brapi:", error);
    return Response.json(
      { error: "Não foi possível carregar os tickers da Brapi." },
      { status: 500 },
    );
  }
}
