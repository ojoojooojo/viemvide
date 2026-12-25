import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { ClientOnly, createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Loader2 } from "lucide-react";
import { z } from "zod";

import { PageShell } from "@/components/vi/PageShell";
import { canonical, IN_TESTING } from "@/lib/site";
import { ActionButton } from "@/components/vi/ActionButton";
import { StepProgress, StepCard } from "@/components/vi/StepProgress";
import { CategoryPicker } from "@/components/vi/CategoryPicker";
import { CopyDetails, ExternalContacts } from "@/components/vi/ExternalNotice";
import { TextField, TextAreaField } from "@/components/vi/Field";
import { SummaryList } from "@/components/vi/SummaryList";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { MediaPicker } from "@/components/vi/MediaPicker";
import { useMediaUpload } from "@/hooks/use-media-upload";
import { categoryName, externalFor, findCategory } from "@/lib/categories";
import { EmergencyNotice } from "@/components/vi/EmergencyNotice";
import { userMessage } from "@/lib/errors";
import { clearDraft, loadDraft, saveDraft } from "@/lib/form-draft";
import { runHousekeeping } from "@/lib/housekeeping.functions";
import { resolveParish, type ParishResult } from "@/lib/parishes.functions";
import { submitOccurrence, type SubmitOccurrenceResult } from "@/lib/occurrences.functions";
import { Turnstile } from "@/components/vi/Turnstile";
import type { LatLng } from "@/components/vi/LocationMap";

const LocationMap = lazy(() => import("@/components/vi/LocationMap"));

const searchSchema = z.object({
  passo: z.number().int().min(1).max(6).optional().catch(undefined),
});

export const Route = createFileRoute("/participar")({
  validateSearch: (search: Record<string, unknown>) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Participar — êvi" },
      {
        name: "description",
        content: "Comunique em poucos passos um problema no espaço público de Castelo de Vide.",
      },
      { property: "og:title", content: "Participar — êvi" },
      {
        property: "og:description",
        content: "Diga onde é e o que se passa. A êvi envia à entidade destinatária.",
      },
      { property: "og:type", content: "website" },
    ],
    links: [canonical("/participar")],
  }),
  component: ParticiparPage,
});

const STEPS = [
  "Localização",
  "Categoria",
  "Descrição",
  "Fotografias",
  "Identificação",
  "Revisão",
] as const;
const DESCRIPTION_STEP = 2;
const EXTERNAL_STEPS = ["Localização", "Categoria", "Descrição", "Revisão"] as const;

const MapFallback = (
  <div className="flex h-64 w-full items-center justify-center rounded-xl border border-border bg-stone-warm/40 text-sm text-muted-foreground">
    A carregar o mapa…
  </div>
);

type ErrorField = "location" | "category" | "description" | "name" | "email";

const isEmail = (value: string) => z.string().email().safeParse(value.trim()).success;

function ParticiparPage() {
  const router = useRouter();
  const navigate = Route.useNavigate();
  const { passo = 1 } = Route.useSearch();
  const [draftId, setDraftId] = useState<string>(() => crypto.randomUUID());
  const [draftState, setDraftState] = useState<"a-ler" | "novo" | "reposto">("a-ler");

  // Passo no endereço, para o botão de retroceder do telemóvel funcionar. Nunca
  // passa do último passo a que se chegou (ex.: depois de actualizar a página).
  const [reached, setReached] = useState(0);
  const step = Math.min(passo - 1, reached);
  const stepRef = useRef<HTMLDivElement>(null);
  const previousStep = useRef(step);

  // Localização
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [geoState, setGeoState] = useState<"a-obter" | "obtida" | "aproximada" | "indisponivel">(
    "a-obter",
  );
  const chosenByHand = useRef(false);
  const moves = useRef(0);
  const [parish, setParish] = useState<ParishResult | null>(null);
  const [parishLoading, setParishLoading] = useState(false);
  const [parishError, setParishError] = useState<string>();

  // Restantes passos
  const [category, setCategory] = useState<string>();
  const [description, setDescription] = useState("");
  const external = externalFor(category);
  const media = useMediaUpload(draftId);
  const { files, uploading } = media;
  const [wantsFollowUp, setWantsFollowUp] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Partial<Record<ErrorField, string>>>({});

  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [result, setResult] = useState<SubmitOccurrenceResult | null>(null);

  const checkParish = useServerFn(resolveParish);
  const sendOccurrence = useServerFn(submitOccurrence);
  const housekeeping = useServerFn(runHousekeeping);

  // Repor o rascunho deste separador. Tem de correr antes do pedido de GPS.
  useEffect(() => {
    const draft = loadDraft();
    if (!draft) {
      setDraftState("novo");
      return;
    }
    chosenByHand.current = true;
    setDraftId(draft.draftId);
    setCoords(draft.coords);
    setParish(draft.parish ? { status: "abrangida", parish: draft.parish } : null);
    if (draft.category) setCategory(draft.category);
    setDescription(draft.description);
    setWantsFollowUp(draft.wantsFollowUp);
    media.restore(draft.files);
    // O nome e o email não são guardados: quem os deu volta a esse passo
    setReached(draft.wantsFollowUp ? Math.min(draft.reached, 4) : draft.reached);
    setDraftState("reposto");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (draftState === "a-ler" || !coords || result) return;
    saveDraft({
      draftId,
      reached,
      coords,
      parish: parish?.status === "abrangida" ? parish.parish : null,
      category: category ?? null,
      description,
      wantsFollowUp,
      files,
    });
  }, [
    draftState,
    result,
    draftId,
    reached,
    coords,
    parish,
    category,
    description,
    wantsFollowUp,
    files,
  ]);

  const startOver = () => {
    clearDraft();
    window.location.assign("/participar");
  };

  const handleSubmit = async () => {
    if (!coords || !category) return;
    setSubmitting(true);
    setSubmitError(undefined);
    try {
      const response = await sendOccurrence({
        data: {
          draftId,
          category,
          description: description.trim(),
          latitude: coords.latitude,
          longitude: coords.longitude,
          media: external ? [] : files.map((file) => ({ path: file.path })),
          ...(wantsFollowUp && !external
            ? { participantName: name.trim(), participantEmail: email.trim() }
            : {}),
          ...(turnstileToken ? { turnstileToken } : {}),
        },
      });
      setResult(response);
      clearDraft();
      housekeeping({ data: { files: true } }).catch(() => undefined);
      window.scrollTo(0, 0);
    } catch (error) {
      setSubmitError(
        userMessage(error, "Não foi possível enviar a participação. Tente novamente."),
      );
      // Cada verificação anti-spam só serve uma vez: pedir outra
      setTurnstileToken(null);
      setAttempt((current) => current + 1);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setGeoState("indisponivel");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        // Uma resposta tardia do GPS nunca substitui o ponto que a pessoa escolheu
        if (chosenByHand.current) return;
        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setParish(null);
        setGeoState(position.coords.accuracy > 100 ? "aproximada" : "obtida");
      },
      () => setGeoState("indisponivel"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    window.scrollTo(0, 0);
    stepRef.current?.focus({ preventScroll: true });
  }, [step]);

  const chooseLocation = (value: LatLng) => {
    moves.current += 1;
    chosenByHand.current = true;
    setCoords(value);
    setParish(null);
    setParishError(undefined);
    setErrors({});
  };

  const advance = () => {
    // Sem envio, ninguém receberia fotografias nem contactos: passa logo à revisão
    const next = external && step === DESCRIPTION_STEP ? STEPS.length - 1 : step + 1;
    setReached((current) => Math.max(current, next));
    void navigate({ search: { passo: next + 1 }, resetScroll: false });
  };

  /** Confirma o ponto e, se for abrangido, segue logo para o passo seguinte. */
  const confirmLocation = async () => {
    if (!coords) {
      setErrors({ location: "Indique primeiro o local no mapa." });
      return;
    }
    if (parish?.status === "abrangida") {
      advance();
      return;
    }
    chosenByHand.current = true;
    setParishLoading(true);
    setParishError(undefined);
    setErrors({});
    try {
      const movesBefore = moves.current;
      const found = await checkParish({ data: coords });
      // O marcador mudou entretanto: esta resposta já não vale
      if (moves.current !== movesBefore) return;
      setParish(found);
      if (found.status === "abrangida") advance();
    } catch {
      setParishError("Não foi possível verificar a localização. Tente novamente.");
    } finally {
      setParishLoading(false);
    }
  };

  const warning = findCategory(category)?.warning;
  const sepna = findCategory(category)?.sepna ?? false;
  const parking = findCategory(category)?.parking ?? false;
  const isLast = step === STEPS.length - 1;

  const findErrors = (): Partial<Record<ErrorField, string>> => {
    if (step === 1 && !category) return { category: "Escolha uma opção da lista." };
    if (step === 2 && description.trim().length < 10) {
      return { description: "Escreva pelo menos uma frase a descrever o problema." };
    }
    if (step === 4 && wantsFollowUp) {
      return {
        ...(name.trim().length < 2 ? { name: "Indique o seu nome." } : {}),
        ...(isEmail(email)
          ? {}
          : { email: "Indique um email válido para receber a ligação de acompanhamento." }),
      };
    }
    return {};
  };

  const goNext = () => {
    const found = findErrors();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    advance();
  };

  const details = coords
    ? `${category ? categoryName(category) : ""}\n${description.trim()}\nLocal: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}\nhttps://www.openstreetmap.org/?mlat=${coords.latitude.toFixed(5)}&mlon=${coords.longitude.toFixed(5)}#map=18/${coords.latitude.toFixed(5)}/${coords.longitude.toFixed(5)}`
    : "";

  if (result && external) {
    return (
      <PageShell title="Participação registada" back={{ to: "/", label: "Início" }}>
        <h1 className="sr-only">Registada no mapa. Falta comunicar à entidade</h1>
        <StepCard title={`Registada no mapa. Falta comunicar ${external.to} ${external.name}`}>
          <p className="text-sm text-muted-foreground">Identificador da participação</p>
          <p className="font-display text-4xl font-extrabold tracking-tight">{result.publicId}</p>
          <StatusMessage tone="aviso" title="A êvi não enviou nada">
            {external.explanation} Use os contactos em baixo para que o problema seja tratado.
          </StatusMessage>
          <CopyDetails text={details} />
          <ExternalContacts external={external} variant="accent" />
          <ActionButton asChild variant="quiet">
            <Link to="/mapa">Ver o mapa</Link>
          </ActionButton>
        </StepCard>
      </PageShell>
    );
  }

  if (result) {
    return (
      <PageShell
        title={result.emailSent && !IN_TESTING ? "Participação enviada" : "Participação registada"}
        back={{ to: "/", label: "Início" }}
      >
        <h1 className="sr-only">A sua participação foi registada</h1>
        <StepCard title="A sua participação foi registada">
          <p className="text-sm text-muted-foreground">Identificador da participação</p>
          <p className="font-display text-4xl font-extrabold tracking-tight">{result.publicId}</p>

          <SummaryList
            items={[
              { label: "Freguesia", value: result.parish },
              { label: "Categoria", value: category ? categoryName(category) : "—" },
              {
                label: "Entidade destinatária",
                value: result.authorities.join(", ") || "—",
              },
              ...(result.copies.length > 0
                ? [{ label: "Em cópia, para conhecimento", value: result.copies.join(", ") }]
                : []),
            ]}
          />

          {IN_TESTING ? (
            <StatusMessage tone="aviso" title="Participação registada em modo de teste">
              A entidade não a recebeu. Se o problema for real, contacte-a directamente.
            </StatusMessage>
          ) : result.emailSent ? (
            <StatusMessage tone="sucesso" title="Comunicação enviada">
              A participação foi enviada directamente à entidade destinatária.
            </StatusMessage>
          ) : (
            <StatusMessage tone="aviso" title="Comunicação por enviar">
              A participação ficou registada com o identificador {result.publicId}, mas a
              comunicação à entidade destinatária ainda não foi enviada. Fica guardada e a êvi volta
              a tentar.
            </StatusMessage>
          )}

          {result.mediaFailed > 0 ? (
            <StatusMessage tone="aviso" title="Ficheiros em falta">
              {result.mediaFailed === 1
                ? "Não foi possível juntar um dos ficheiros."
                : `Não foi possível juntar ${result.mediaFailed} ficheiros.`}
            </StatusMessage>
          ) : null}

          {sepna ? <SepnaNotice /> : null}
          {parking ? <ParkingNotice /> : null}

          {wantsFollowUp ? (
            <FollowUpLink
              token={result.followUpToken}
              sentTo={result.linkEmailSent ? email : null}
            />
          ) : null}

          <ActionButton asChild variant="secondary">
            <Link to="/">Voltar ao início</Link>
          </ActionButton>
        </StepCard>
      </PageShell>
    );
  }

  return (
    <PageShell title="Participar" back={{ to: "/", label: "Início" }}>
      <h1 className="sr-only">Participar</h1>
      <StepProgress
        steps={external ? EXTERNAL_STEPS : STEPS}
        current={external ? Math.min(step, EXTERNAL_STEPS.length - 1) : step}
      />

      <div
        ref={stepRef}
        tabIndex={-1}
        role="group"
        aria-label={`Passo ${step + 1} de ${STEPS.length}: ${STEPS[step]}`}
        className="mt-6 focus:outline-none"
      >
        {step === 0 ? (
          <StepCard
            title="O problema está aqui?"
            help="Ponha o marcador no local do problema. A êvi identifica a freguesia por si."
          >
            <EmergencyNotice />

            {draftState === "reposto" ? (
              <StatusMessage tone="info" title="Guardámos o que já tinha preenchido">
                Pode continuar ou{" "}
                <button type="button" onClick={startOver} className="font-semibold underline">
                  começar de novo
                </button>
                .
              </StatusMessage>
            ) : null}

            {geoState === "a-obter" && !coords ? (
              <StatusMessage tone="info" title="A obter a sua localização…">
                Se o telemóvel pedir autorização, aceite para colocarmos o marcador no sítio certo.
              </StatusMessage>
            ) : null}

            {geoState === "indisponivel" && !coords ? (
              <StatusMessage tone="aviso" title="Não conseguimos obter a sua localização">
                Pode indicar o local no mapa: toque no ponto onde está o problema.
              </StatusMessage>
            ) : null}

            {geoState === "aproximada" && !parish ? (
              <StatusMessage tone="aviso" title="Localização aproximada">
                O telemóvel não indicou o sítio exacto. Ajuste o marcador antes de confirmar.
              </StatusMessage>
            ) : null}

            <ClientOnly fallback={MapFallback}>
              <Suspense fallback={MapFallback}>
                <LocationMap value={coords} onChange={chooseLocation} />
              </Suspense>
            </ClientOnly>

            <p className="text-sm text-muted-foreground">
              Toque no mapa ou arraste o marcador para ajustar a localização.
            </p>

            {parishError ? (
              <StatusMessage tone="erro" title="Erro ao verificar o local">
                {parishError}
              </StatusMessage>
            ) : null}

            {parish?.status === "abrangida" ? (
              <StatusMessage tone="sucesso" title={`Freguesia: ${parish.parish}`}>
                A localização está confirmada.
              </StatusMessage>
            ) : null}

            {parish?.status === "fora-de-ambito" ? (
              <StatusMessage tone="aviso" title="Local não abrangido pela êvi">
                Este ponto fica em {parish.parish}, que não está abrangida pela êvi. Pode corrigir a
                localização no mapa.
              </StatusMessage>
            ) : null}

            {parish?.status === "fora-do-concelho" ? (
              <StatusMessage tone="aviso" title="Fora do concelho">
                A êvi destina-se a problemas no concelho de Castelo de Vide. Pode corrigir a
                localização no mapa.
              </StatusMessage>
            ) : null}

            <FieldError message={errors.location} />
          </StepCard>
        ) : null}

        {step === 1 ? (
          <StepCard
            title="Que tipo de problema é?"
            help="Toque na categoria e escolha a opção mais próxima. Se tiver dúvidas, escolha “Outro”."
          >
            <CategoryPicker
              value={category}
              onChange={(value) => {
                setCategory(value);
                setErrors({});
              }}
            />
            {warning ? <StatusMessage tone="erro" title={warning} /> : null}
            {sepna ? <SepnaNotice /> : null}
            {parking ? <ParkingNotice /> : null}
            {external ? (
              <div className="space-y-4 rounded-xl border-2 border-primary p-4">
                <h3 className="text-xl font-extrabold">
                  Isto é com {external.the} {external.name}
                </h3>
                <p>{external.explanation} Por isso, a êvi não envia a participação por si.</p>
                <p>
                  <strong>Pode registá-la na mesma no mapa da êvi.</strong> Continue: no fim
                  mostramos-lhe os contactos e pode copiar o que escreveu.
                </p>
                <p className="border-t border-border pt-4 text-sm font-semibold">
                  Se preferir sair já, sem registar no mapa:
                </p>
                <ExternalContacts external={external} />
              </div>
            ) : null}
            <FieldError message={errors.category} />
          </StepCard>
        ) : null}

        {step === 2 ? (
          <StepCard
            title="O que está a acontecer?"
            help="Descreva claramente o problema e, se possível, indique a solução que considera necessária."
          >
            <TextAreaField
              label="Descrição"
              value={description}
              error={errors.description}
              onChange={(event) => {
                setDescription(event.target.value);
                setErrors({});
              }}
              maxLength={2000}
              placeholder={
                sepna
                  ? "Há entulho despejado junto ao caminho da Quinta do Prado, a 200 metros da capela, do lado esquerdo de quem vem da vila."
                  : "O passeio está obstruído por vegetação, impedindo a passagem de peões. Solicito a limpeza e corte da vegetação."
              }
            />
            {sepna ? (
              <StatusMessage tone="info" title="Explique bem onde é">
                O SEPNA recebe participações de todo o País. Diga o nome do sítio ou da quinta, o
                caminho e um ponto de referência. A êvi junta o concelho, a freguesia e as
                coordenadas.
              </StatusMessage>
            ) : null}
            <StatusMessage tone="aviso" title="Esta descrição fica pública no mapa">
              Não escreva nomes, contactos, matrículas nem outros dados pessoais, seus ou de outras
              pessoas.
            </StatusMessage>
          </StepCard>
        ) : null}

        {step === 3 ? (
          <StepCard
            title="Fotografias ou vídeo"
            help="Ajuda a entidade a perceber o problema. É opcional."
          >
            <MediaPicker media={media} />

            <p className="text-sm font-medium text-foreground">
              {parking
                ? "Aqui a matrícula deve ver-se: a fotografia segue só para a GNR. Evite pessoas e o interior de casas."
                : "Mostre só o problema: evite pessoas, matrículas e o interior de casas."}
            </p>

            <StatusMessage tone="info" title="As fotografias não são públicas">
              Os ficheiros ficam guardados de forma privada e são enviados apenas à entidade
              destinatária. Retiramos das fotografias os dados ocultos do telemóvel. Os vídeos (até
              50 MB) seguem como estão e podem incluir o local e o modelo do aparelho.
            </StatusMessage>
          </StepCard>
        ) : null}

        {step === 4 ? (
          <StepCard
            title="Quer acompanhar esta participação?"
            help="Não é obrigatório e nunca precisa de criar conta nem palavra-passe."
          >
            <label className="flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-4">
              <input
                type="checkbox"
                checked={wantsFollowUp}
                onChange={(event) => {
                  setWantsFollowUp(event.target.checked);
                  setErrors({});
                }}
                className="size-5 accent-[var(--color-primary)]"
              />
              <span className="text-base font-semibold">
                Sim, quero acompanhar esta participação
              </span>
            </label>

            {wantsFollowUp ? (
              <>
                <p className="rounded-xl border border-border bg-secondary p-4 text-sm font-medium">
                  Os seus dados são utilizados apenas para esta participação e não são publicados. O
                  nome e o email seguem para a entidade destinatária, para lhe poder responder.
                </p>
                <TextField
                  label="Nome"
                  value={name}
                  autoComplete="name"
                  maxLength={120}
                  error={errors.name}
                  onChange={(event) => {
                    setName(event.target.value);
                    setErrors({});
                  }}
                  placeholder="O seu nome"
                />
                <TextField
                  label="Email"
                  type="email"
                  value={email}
                  autoComplete="email"
                  maxLength={200}
                  error={errors.email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setErrors({});
                  }}
                  placeholder="nome@exemplo.pt"
                />
              </>
            ) : (
              <p className="rounded-xl border border-border bg-secondary p-4 text-sm font-medium">
                Se não pedir para acompanhar, não pedimos nem guardamos a sua identificação.
              </p>
            )}
          </StepCard>
        ) : null}

        {step === 5 ? (
          <StepCard
            title={external ? "Confirme antes de registar" : "Confirme antes de enviar"}
            help="Verifique os dados. Pode voltar atrás e corrigir."
          >
            <SummaryList
              items={[
                { label: "Categoria", value: category ? categoryName(category) : "—" },
                {
                  label: "Descrição",
                  value: <span className="whitespace-pre-wrap">{description}</span>,
                },
                {
                  label: "Localização",
                  value: coords
                    ? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
                    : "—",
                },
                {
                  label: "Freguesia",
                  value: parish?.status === "abrangida" ? parish.parish : "—",
                },
                ...(external
                  ? [{ label: "Entidade", value: `${external.name}, a contactar por si` }]
                  : [
                      {
                        label: "Fotografias e vídeo",
                        value:
                          files.length === 0
                            ? "Sem ficheiros"
                            : `${files.length} ficheiro${files.length > 1 ? "s" : ""}`,
                      },
                      {
                        label: "Acompanhamento",
                        value: wantsFollowUp ? `Sim — ${name} (${email})` : "Sem identificação",
                      },
                    ]),
              ]}
            />
            <p className="text-sm text-muted-foreground">
              {external ? "Ao registar" : "Ao enviar"}, a categoria, a descrição, a data e o local
              ficam visíveis no mapa público durante seis meses. Saiba mais na{" "}
              <Link to="/privacidade" target="_blank" className="font-semibold underline">
                política de privacidade
              </Link>
              .
            </p>
            <Turnstile key={attempt} onToken={setTurnstileToken} />
            {submitError ? (
              <StatusMessage tone="erro" title="Não foi possível enviar">
                {submitError}
              </StatusMessage>
            ) : null}
          </StepCard>
        ) : null}
      </div>

      <div className="mt-6 space-y-3">
        {isLast ? (
          <ActionButton variant="accent" onClick={() => void handleSubmit()} disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 aria-hidden="true" className="animate-spin" /> A enviar…
              </>
            ) : external ? (
              "Registar no mapa e ver os contactos"
            ) : (
              "Enviar participação"
            )}
          </ActionButton>
        ) : step === 0 ? (
          <ActionButton
            variant="accent"
            onClick={() => void confirmLocation()}
            disabled={parishLoading}
          >
            {parishLoading ? (
              <>
                <Loader2 aria-hidden="true" className="animate-spin" /> A verificar o local…
              </>
            ) : (
              "Sim, é aqui"
            )}
          </ActionButton>
        ) : (
          <ActionButton variant="accent" onClick={goNext} disabled={step === 3 && uploading}>
            {external && step === 1 ? "Continuar e registar no mapa" : "Continuar"}
          </ActionButton>
        )}

        {step > 0 ? (
          <ActionButton
            variant="secondary"
            onClick={() => router.history.back()}
            disabled={submitting}
          >
            Voltar atrás
          </ActionButton>
        ) : (
          <ActionButton asChild variant="secondary">
            <Link to="/">Cancelar</Link>
          </ActionButton>
        )}
      </div>
    </PageShell>
  );
}

/** O email avisa a GNR; a denúncia formal, identificada, faz-se na aplicação. */
function ParkingNotice() {
  return (
    <StatusMessage
      tone="info"
      title={
        IN_TESTING
          ? "Em testes: o posto da GNR ainda não é avisado"
          : "A êvi avisa o posto da GNR por email"
      }
    >
      Se o veículo impede a passagem agora, ligue:{" "}
      <a href="tel:+351245901314" className="font-semibold underline">
        245 901 314
      </a>
      . Para fazer também uma denúncia formal, com o seu nome e a matrícula, há a aplicação gratuita
      Denúncia de Estacionamento, para{" "}
      <a
        href="https://play.google.com/store/apps/details?id=com.form.parking.violation"
        target="_blank"
        rel="noreferrer"
        className="font-semibold underline"
      >
        Android
      </a>{" "}
      e{" "}
      <a
        href="https://apps.apple.com/pt/app/den%C3%BAncia-estacionamento/id1560564781"
        target="_blank"
        rel="noreferrer"
        className="font-semibold underline"
      >
        iPhone
      </a>{" "}
      (versão de 2021, com queixas de falhas). Não é da êvi nem da GNR: foi criada por um cidadão.
    </StatusMessage>
  );
}

/** Para o que está a acontecer agora, um email não chega. */
function SepnaNotice() {
  return (
    <StatusMessage tone="info" title="Está a acontecer agora? Ligue">
      GNR de Nisa, que cobre o concelho:{" "}
      <a href="tel:+351245410116" className="font-semibold underline">
        245 410 116
      </a>
      . Linha SOS Ambiente e Território, 24 horas:{" "}
      <a href="tel:+351808200520" className="font-semibold underline">
        808 200 520
      </a>
      .
    </StatusMessage>
  );
}

function FieldError({ message }: { message?: string | undefined }) {
  return message ? (
    <p role="alert" className="text-sm font-medium text-destructive">
      {message}
    </p>
  ) : null;
}

function FollowUpLink({ token, sentTo }: { token: string; sentTo: string | null }) {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/ocorrencia/${token}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <StatusMessage tone="info" title="Guarde a ligação para acompanhar">
        {sentTo
          ? `Enviámos a ligação privada para ${sentTo}. Se não a encontrar, veja no correio não solicitado.`
          : "Não foi possível enviar-lhe a ligação por email. Copie-a agora: não a conseguimos recuperar depois."}
      </StatusMessage>
      <TextField
        label="Ligação privada"
        value={url}
        readOnly
        onFocus={(event) => event.target.select()}
      />
      <ActionButton variant="primary" onClick={() => void copy()}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        <span aria-live="polite">{copied ? "Ligação copiada" : "Copiar ligação"}</span>
      </ActionButton>
      <ActionButton asChild variant="secondary">
        <Link to="/ocorrencia/$token" params={{ token }}>
          Acompanhar a participação
        </Link>
      </ActionButton>
    </>
  );
}
