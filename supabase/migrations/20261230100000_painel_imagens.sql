-- Fase B: pool de imagens por categoria
-- Quando o feed não traz imagem válida, o painel usa uma imagem
-- aleatória do pool da categoria (crédito "Imagem ilustrativa").

create table if not exists painel_imagens (
  id uuid primary key default gen_random_uuid(),
  categoria text not null,
  url text not null,
  criado_em timestamptz not null default now()
);

alter table painel_imagens enable row level security;

create policy "painel_imagens_leitura" on painel_imagens
  for select using (true);
create policy "painel_imagens_escrita" on painel_imagens
  for all using (true) with check (true);
