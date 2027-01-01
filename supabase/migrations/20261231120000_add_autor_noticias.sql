-- Coluna de autor em noticias: preenchida pelo cron a partir
-- do painel (painel_autores). Leitura pública; escrita só via service role.
alter table public.noticias add column if not exists autor text;
