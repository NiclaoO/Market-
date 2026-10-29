export async function GET() {
  try {
    const resposta = await fetch(
      "https://brapi.dev/api/v2/tickers",
      { cache: "no-store" },
    );

    if (!resposta.ok) {
      return Response.json(
        { error: "Não foi possível carregar os tickers da Brapi." },
        { status: resposta.status },
      );
    }

    return Response.json(await resposta.json(), {
      headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" },
    });
  } catch (error) {
    console.error("Erro ao buscar tickers na Brapi:", error);
    return Response.json(
      { error: "Não foi possível carregar os tickers da Brapi." },
      { status: 500 },
    );
  }
}
