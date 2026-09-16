CREATE SEQUENCE public.occurrence_public_seq START 1;

CREATE TABLE public.occurrences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id text NOT NULL UNIQUE DEFAULT ('CV-' || lpad(nextval('public.occurrence_public_seq')::text, 4, '0')),
  created_at timestamptz NOT NULL DEFAULT now(),
  category text NOT NULL,
  description text NOT NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  parish text NOT NULL,
  participant_name text,
  participant_email text,
  follow_up_token text NOT NULL UNIQUE,
  public_visible boolean NOT NULL DEFAULT true
);

CREATE TABLE public.media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurrence_id uuid NOT NULL REFERENCES public.occurrences(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.authorities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  categories text[] NOT NULL DEFAULT '{}',
  parishes text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.occurrence_authorities (
  occurrence_id uuid NOT NULL REFERENCES public.occurrences(id) ON DELETE CASCADE,
  authority_id uuid NOT NULL REFERENCES public.authorities(id) ON DELETE RESTRICT,
  sent_at timestamptz,
  status text NOT NULL DEFAULT 'pendente',
  last_error text,
  message_copy text,
  PRIMARY KEY (occurrence_id, authority_id)
);

CREATE INDEX occurrences_created_at_idx ON public.occurrences (created_at DESC);
CREATE INDEX media_occurrence_idx ON public.media (occurrence_id);

GRANT ALL ON public.occurrences TO service_role;
GRANT ALL ON public.media TO service_role;
GRANT ALL ON public.authorities TO service_role;
GRANT ALL ON public.occurrence_authorities TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.occurrence_public_seq TO service_role;

ALTER TABLE public.occurrences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authorities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.occurrence_authorities ENABLE ROW LEVEL SECURITY;

-- Sem politicas para anon/authenticated: o acesso e feito apenas no servidor.

INSERT INTO public.authorities (name, email, categories, parishes) VALUES
('Câmara Municipal de Castelo de Vide', 'geral@exemplo-cm-castelodevide.pt',
 ARRAY['ruas-passeios','iluminacao','agua-saneamento','estacionamento-sinalizacao','equipamentos','outro'], '{}'),
('Junta de Freguesia de Santa Maria da Devesa', 'geral@exemplo-jf-santamariadadevesa.pt',
 ARRAY['higiene-residuos','espacos-verdes','animais'], ARRAY['Santa Maria da Devesa']),
('Junta de Freguesia de São João Baptista', 'geral@exemplo-jf-saojoaobaptista.pt',
 ARRAY['higiene-residuos','espacos-verdes','animais'], ARRAY['São João Baptista']),
('Junta de Freguesia de Santiago Maior', 'geral@exemplo-jf-santiagomaior.pt',
 ARRAY['higiene-residuos','espacos-verdes','animais'], ARRAY['Santiago Maior']);