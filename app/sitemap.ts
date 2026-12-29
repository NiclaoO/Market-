import type { MetadataRoute } from "next";
import { supabase } from "../supabaseClient";

const SITE_URL = "https://marketatlasx.netlify.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const principal: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 1,
    },
  ];

  try {
    const { data, error } = await supabase
      .from("noticias")
      .select("id, created_at")
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) {
      console.error("Erro ao consultar notícias para o sitemap:", error);
      return principal;
    }

    for (const noticia of data ?? []) {
      principal.push({
        url: `${SITE_URL}/artigo/${noticia.id}`,
        lastModified: noticia.created_at ?? new Date(),
        changeFrequency: "daily",
        priority: 0.8,
      });
    }
  } catch (error) {
    console.error("Erro ao montar sitemap:", error);
  }

  return principal;
}
