-- Leitura pública apenas das colunas não pessoais, com RLS.
-- Nunca expor participant_name, participant_email nem follow_up_token.

CREATE POLICY "Ocorrencias publicas dos ultimos 6 meses"
  ON public.occurrences
  FOR SELECT
  TO anon, authenticated
  USING (public_visible = true AND created_at >= now() - interval '6 months');

-- Grant ao nível da coluna: só as colunas seguras.
GRANT SELECT (id, public_id, created_at, category, description, latitude, longitude, parish)
  ON public.occurrences TO anon, authenticated;

CREATE VIEW public.occurrences_public
WITH (security_invoker = on) AS
  SELECT id, public_id, created_at, category, description, latitude, longitude, parish
  FROM public.occurrences;

GRANT SELECT ON public.occurrences_public TO anon, authenticated;