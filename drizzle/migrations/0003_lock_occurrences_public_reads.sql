-- Fechar por completo o acesso público directo à tabela occurrences.
REVOKE ALL ON public.occurrences FROM anon, authenticated;
DROP POLICY IF EXISTS "Ocorrencias publicas dos ultimos 6 meses" ON public.occurrences;

-- A leitura pública passa apenas pela vista, que só contém colunas não pessoais
-- e já filtra por visibilidade e pelos últimos 6 meses.
DROP VIEW IF EXISTS public.occurrences_public;

CREATE VIEW public.occurrences_public
WITH (security_invoker = off) AS
  SELECT id, public_id, created_at, category, description, latitude, longitude, parish
  FROM public.occurrences
  WHERE public_visible = true
    AND created_at >= now() - interval '6 months';

REVOKE ALL ON public.occurrences_public FROM anon, authenticated;
GRANT SELECT ON public.occurrences_public TO anon, authenticated;