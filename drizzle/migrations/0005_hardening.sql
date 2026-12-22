-- O acesso às tabelas é feito só no servidor: o papel anónimo não precisa de permissões.
REVOKE ALL ON public.authorities, public.media, public.occurrence_authorities FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.parishes FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.occurrence_public_seq FROM anon, authenticated;

-- lpad corta números com mais de 4 algarismos: CV-10000 passaria a CV-1000.
CREATE OR REPLACE FUNCTION public.next_occurrence_public_id() RETURNS text
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT 'CV-' || lpad(n::text, greatest(4, length(n::text)), '0')
  FROM (SELECT nextval('public.occurrence_public_seq') AS n) AS seq
$$;
REVOKE ALL ON FUNCTION public.next_occurrence_public_id() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_occurrence_public_id() TO service_role;
ALTER TABLE public.occurrences ALTER COLUMN public_id SET DEFAULT public.next_occurrence_public_id();

ALTER TABLE public.occurrences
  ADD CONSTRAINT occurrences_category_check CHECK (category IN (
    'higiene-residuos', 'ruas-passeios', 'iluminacao', 'espacos-verdes', 'equipamentos',
    'agua-saneamento', 'estacionamento-sinalizacao', 'animais', 'outro'));

-- Formatos aceites no armazenamento privado.
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','video/webm'],
    file_size_limit = 52428800
WHERE id = 'occurrence-media';
