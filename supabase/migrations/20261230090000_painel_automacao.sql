-- Painel de automação (Fase A)
-- Estrutura: configuração única, feeds cadastrados, prompts por categoria
-- e autores por categoria. RLS permissivo para anon, igual ao modelo
-- atual do projeto (o admin não tem autenticação própria).

-- 1) Configuração única (uma linha, id = 1)
create table if not exists painel_config (
  id smallint primary key default 1 check (id = 1),
  site_ativo boolean not null default true,
  ia_provedor text not null default 'gemini',
  ia_modelo text not null default 'gemini-3.5-flash-lite',
  temperatura numeric not null default 0.6,
  tokens_max int not null default 4096,
  palavras_min int not null default 50,
  intervalo_min int not null default 30,
  prompt_geral text,
  atualizado_em timestamptz not null default now()
);

-- 2) Feeds RSS cadastrados no painel
create table if not exists painel_feeds (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  url text not null unique,
  categoria text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- 3) Prompt específico por categoria (vazio = usa o prompt padrão)
create table if not exists painel_prompts (
  categoria text primary key,
  prompt text not null,
  atualizado_em timestamptz not null default now()
);

-- 4) Autor por categoria (coluna `autor` da tabela noticias é
--    uma melhoria futura; por ora fica registrado no painel)
create table if not exists painel_autores (
  categoria text primary key,
  autor text not null,
  atualizado_em timestamptz not null default now()
);

-- Linha padrão de configuração
insert into painel_config (id) values (1)
on conflict (id) do nothing;

-- RLS (mesmo modelo do restante do projeto: anon le e escreve)
alter table painel_config enable row level security;
alter table painel_feeds enable row level security;
alter table painel_prompts enable row level security;
alter table painel_autores enable row level security;

create policy "painel_config_leitura" on painel_config
  for select using (true);
create policy "painel_config_escrita" on painel_config
  for all using (true) with check (true);

create policy "painel_feeds_leitura" on painel_feeds
  for select using (true);
create policy "painel_feeds_escrita" on painel_feeds
  for all using (true) with check (true);

create policy "painel_prompts_leitura" on painel_prompts
  for select using (true);
create policy "painel_prompts_escrita" on painel_prompts
  for all using (true) with check (true);

create policy "painel_autores_leitura" on painel_autores
  for select using (true);
create policy "painel_autores_escrita" on painel_autores
  for all using (true) with check (true);
