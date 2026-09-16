CREATE TABLE public.parishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  geometry jsonb NOT NULL,
  in_scope boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.parishes TO anon;
GRANT SELECT ON public.parishes TO authenticated;
GRANT ALL ON public.parishes TO service_role;

ALTER TABLE public.parishes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Limites das freguesias sao publicos"
ON public.parishes FOR SELECT
TO anon, authenticated
USING (true);

INSERT INTO public.parishes (name, geometry, in_scope) VALUES
('Santa Maria da Devesa', '{"type":"Polygon","coordinates":[[[-7.600,39.390],[-7.455,39.390],[-7.455,39.470],[-7.600,39.470],[-7.600,39.390]]]}'::jsonb, true),
('São João Baptista', '{"type":"Polygon","coordinates":[[[-7.455,39.390],[-7.320,39.390],[-7.320,39.470],[-7.455,39.470],[-7.455,39.390]]]}'::jsonb, true),
('Santiago Maior', '{"type":"Polygon","coordinates":[[[-7.600,39.300],[-7.320,39.300],[-7.320,39.390],[-7.600,39.390],[-7.600,39.300]]]}'::jsonb, true),
('Nossa Senhora da Graça de Póvoa e Meadas', '{"type":"Polygon","coordinates":[[[-7.600,39.470],[-7.320,39.470],[-7.320,39.580],[-7.600,39.580],[-7.600,39.470]]]}'::jsonb, false);