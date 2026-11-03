import { redirect } from "next/navigation";

export default async function ArtigoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/noticia/${encodeURIComponent(id)}`);
}
