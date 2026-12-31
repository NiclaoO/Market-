-- Travamento de segurança (método mais seguro):
--   1) anon key vira SOMENTE-LEITURA (public reads)
--   2) todas as escritas passam a exigir a service_role key,
--      que só existe no servidor (Netlify env / .env.local)
--
-- ANTES DE APLICAR: cadastre SUPABASE_SERVICE_ROLE_KEY no Netlify
-- (Site configuration → Environment variables) e no .env.local.
-- Sem ela, o cron e o editor param de escrever.
--
-- A service_role IGNORA o RLS, então rotas de servidor continuam
-- funcionando normalmente.

-- 1) painel_* : anon só lê ------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'painel_config', 'painel_feeds', 'painel_prompts',
    'painel_autores', 'painel_imagens'
  ] loop
    execute format('drop policy if exists anon_leitura on %I', t);
    execute format('drop policy if exists anon_escrita on %I', t);
    execute format('drop policy if exists public_all on %I', t);
    execute format('drop policy if exists authenticated_all on %I', t);
    execute format(
      'create policy anon_leitura on %I for select to anon using (true)',
      t
    );
    -- garante que não sobrou policy de escrita para papéis não-service
    execute format('revoke insert, update, delete on %I from anon, authenticated', t);
  end loop;
end $$;

-- 2) noticias : anon só lê ------------------------------------------------
drop policy if exists anon_leitura on public.noticias;
drop policy if exists anon_escrita on public.noticias;
drop policy if exists public_all on public.noticias;
drop policy if exists authenticated_all on public.noticias;
drop policy if exists noticias_insert on public.noticias;
drop policy if exists noticias_update on public.noticias;
drop policy if exists noticias_delete on public.noticias;

create policy anon_leitura on public.noticias
  for select to anon using (true);

revoke insert, update, delete on public.noticias from anon, authenticated;

-- 3) conforto: grants explícitos de leitura (caso algum grant tenha ido junto)
grant select on public.noticias to anon;
grant select on painel_config, painel_feeds, painel_prompts,
  painel_autores, painel_imagens to anon;
