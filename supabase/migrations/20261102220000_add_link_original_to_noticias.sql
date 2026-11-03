alter table public.noticias
  add column if not exists link_original text;

create unique index if not exists noticias_link_original_key
  on public.noticias (link_original);
