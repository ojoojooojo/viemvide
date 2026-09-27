import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ClientOnly } from "@tanstack/react-router";
import { Camera, Loader2, MapPin, Trash2 } from "lucide-react";

import { PageShell } from "@/components/vi/PageShell";
import { ActionButton } from "@/components/vi/ActionButton";
import { StepProgress, StepCard } from "@/components/vi/StepProgress";
import { CategoryPicker, categoryLabel } from "@/components/vi/CategoryPicker";
import { TextField, TextAreaField } from "@/components/vi/Field";
import { SummaryList } from "@/components/vi/SummaryList";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { supabase } from "@/integrations/supabase/client";
import { resolveParish, type ParishResult } from "@/lib/parishes.functions";
import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  MAX_FILES,
  MEDIA_BUCKET,
  createMediaUploadUrl,
} from "@/lib/media.functions";
import {
  submitOccurrence,
  type SubmitOccurrenceResult,
} from "@/lib/occurrences.functions";
import { Turnstile } from "@/components/vi/Turnstile";
import type { LatLng } from "@/components/vi/LocationMap";

const LocationMap = lazy(() => import("@/components/vi/LocationMap"));

export const Route = createFileRoute("/participar")({
  head: () => ({
    meta: [
      { title: "Participar — Vi" },
      {
        name: "description",
        content:
          "Comunique em poucos passos um problema no espaço público de Castelo de Vide.",
      },
      { property: "og:title", content: "Participar — Vi" },
      {
        property: "og:description",
        content: "Diga onde é e o que se passa. A Vi envia à entidade destinatária.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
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

type UploadedFile = {
  path: string;
  type: "image" | "video";
  name: string;
};

const MapFallback = (
  <div className="flex h-64 w-full items-center justify-center rounded-xl border border-border bg-stone-warm/40 text-sm text-muted-foreground">
    A carregar o mapa…
  </div>
);

function ParticiparPage() {
  const [draftId] = useState(() => crypto.randomUUID());
  const [step, setStep] = useState(0);

  // Localização
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [geoState, setGeoState] = useState<"a-obter" | "obtida" | "indisponivel">("a-obter");
  const [confirmed, setConfirmed] = useState(false);
  const [parish, setParish] = useState<ParishResult | null>(null);
  const [parishLoading, setParishLoading] = useState(false);
  const [parishError, setParishError] = useState<string>();

  // Restantes passos
  const [category, setCategory] = useState<string>();
  const [description, setDescription] = useState("");
  const [descriptionError, setDescriptionError] = useState<string>();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string>();
  const [wantsFollowUp, setWantsFollowUp] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string>();

  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [result, setResult] = useState<SubmitOccurrenceResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const checkParish = useServerFn(resolveParish);
  const requestUploadUrl = useServerFn(createMediaUploadUrl);
  const sendOccurrence = useServerFn(submitOccurrence);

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
          media: files.map((file) => ({ path: file.path, type: file.type })),
          ...(wantsFollowUp && name.trim() ? { participantName: name.trim() } : {}),
          ...(wantsFollowUp && email.trim() ? { participantEmail: email.trim() } : {}),
          ...(turnstileToken ? { turnstileToken } : {}),
        },
      });
      setResult(response);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a ocorrência. Tente novamente.",
      );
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
        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setGeoState("obtida");
      },
      () => setGeoState("indisponivel"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

  const confirmLocation = useCallback(async () => {
    if (!coords) return;
    setParishLoading(true);
    setParishError(undefined);
    try {
      const result = await checkParish({ data: coords });
      setParish(result);
      setConfirmed(true);
    } catch {
      setParishError("Não foi possível verificar a localização. Tente novamente.");
    } finally {
      setParishLoading(false);
    }
  }, [checkParish, coords]);

  const resetLocation = () => {
    setConfirmed(false);
    setParish(null);
    setParishError(undefined);
  };

  const handleFiles = async (selected: FileList | null) => {
    if (!selected || selected.length === 0) return;
    setUploadError(undefined);
    setUploading(true);
    try {
      for (const file of Array.from(selected)) {
        if (files.length + 1 > MAX_FILES) {
          setUploadError(`Pode juntar até ${MAX_FILES} ficheiros.`);
          break;
        }
        const signed = await requestUploadUrl({
          data: {
            draftId,
            fileName: file.name,
            mimeType: file.type,
            size: file.size,
          },
        });
        const { error } = await supabase.storage
          .from(MEDIA_BUCKET)
          .uploadToSignedUrl(signed.path, signed.token, file);
        if (error) throw new Error(error.message);
        setFiles((current) => [
          ...current,
          { path: signed.path, type: signed.type, name: file.name },
        ]);
      }
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Não foi possível juntar o ficheiro. Tente novamente.",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeFile = (path: string) => {
    setFiles((current) => current.filter((file) => file.path !== path));
  };

  const locationReady = confirmed && parish?.status === "abrangida";
  const isLast = step === STEPS.length - 1;

  const canContinue = (() => {
    if (step === 0) return locationReady;
    if (step === 1) return Boolean(category);
    if (step === 2) return description.trim().length >= 10;
    if (step === 3) return !uploading;
    if (step === 4)
      return !wantsFollowUp || (name.trim().length > 1 && /\S+@\S+\.\S+/.test(email));
    return false;
  })();

  const goNext = () => {
    if (step === 2 && description.trim().length < 10) {
      setDescriptionError("Escreva pelo menos uma frase a descrever o problema.");
      return;
    }
    if (step === 4 && wantsFollowUp && !/\S+@\S+\.\S+/.test(email)) {
      setEmailError("Indique um email válido para receber a ligação de acompanhamento.");
      return;
    }
    setDescriptionError(undefined);
    setEmailError(undefined);
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  };

  if (result) {
    return (
      <PageShell title="Ocorrência enviada" back={{ to: "/", label: "Início" }}>
        <StepCard
          title="A sua ocorrência foi registada"
          help="A ocorrência foi enviada directamente à entidade destinatária."
        >
          <p className="text-sm text-muted-foreground">Identificador da ocorrência</p>
          <p className="font-display text-4xl font-extrabold tracking-tight">
            {result.publicId}
          </p>

          <SummaryList
            items={[
              { label: "Freguesia", value: result.parish },
              { label: "Categoria", value: categoryLabel(category) ?? "—" },
              {
                label: "Entidade destinatária",
                value: result.authorities.join(", ") || "—",
              },
            ]}
          />

          {result.emailSent ? (
            <StatusMessage tone="sucesso" title="Comunicação enviada">
              A ocorrência foi enviada directamente à entidade destinatária.
            </StatusMessage>
          ) : (
            <StatusMessage tone="aviso" title="Comunicação por enviar">
              A ocorrência ficou registada com o identificador {result.publicId}, mas a
              comunicação à entidade destinatária ainda não foi enviada. Fica guardada e será
              enviada mais tarde.
            </StatusMessage>
          )}

          {wantsFollowUp && email ? (
            <StatusMessage tone="info" title="Pode acompanhar esta ocorrência">
              Guardámos o seu contacto apenas para esta ocorrência. Pode acompanhá-la através da
              ligação privada abaixo — não é publicada no mapa.
            </StatusMessage>
          ) : null}

          {wantsFollowUp && email ? (
            <ActionButton asChild variant="primary">
              <Link to="/ocorrencia/$token" params={{ token: result.followUpToken }}>
                Acompanhar a ocorrência
              </Link>
            </ActionButton>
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
      <StepProgress steps={STEPS} current={step} />

      <div className="mt-6">
        {step === 0 ? (
          <StepCard
            title="O problema está aqui?"
            help="Confirme o ponto no mapa. A Vi identifica a freguesia por si."
          >
            {geoState === "a-obter" ? (
              <StatusMessage tone="info" title="A obter a sua localização…">
                Se o telemóvel pedir autorização, aceite para colocarmos o marcador no sítio
                certo.
              </StatusMessage>
            ) : null}

            {geoState === "indisponivel" && !coords ? (
              <StatusMessage tone="aviso" title="Não conseguimos obter a sua localização">
                Pode indicar o local no mapa: toque no ponto onde está o problema.
              </StatusMessage>
            ) : null}

            <ClientOnly fallback={MapFallback}>
              <Suspense fallback={MapFallback}>
                <LocationMap
                  value={coords}
                  onChange={(value) => {
                    setCoords(value);
                    resetLocation();
                  }}
                />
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

            {confirmed && parish?.status === "abrangida" ? (
              <StatusMessage tone="sucesso" title={`Freguesia: ${parish.parish}`}>
                A localização está confirmada. Pode continuar.
              </StatusMessage>
            ) : null}

            {confirmed && parish?.status === "fora-de-ambito" ? (
              <StatusMessage tone="aviso" title="Local não abrangido pela Vi">
                Este ponto fica em {parish.parish}, que não está abrangida pela Vi. Pode corrigir
                a localização no mapa.
              </StatusMessage>
            ) : null}

            {confirmed && parish?.status === "fora-do-concelho" ? (
              <StatusMessage tone="aviso" title="Fora do concelho">
                A Vi destina-se a ocorrências no concelho de Castelo de Vide. Pode corrigir a
                localização no mapa.
              </StatusMessage>
            ) : null}

            {!confirmed ? (
              <ActionButton
                variant="primary"
                onClick={() => void confirmLocation()}
                disabled={!coords || parishLoading}
              >
                {parishLoading ? (
                  <>
                    <Loader2 aria-hidden="true" className="animate-spin" /> A verificar…
                  </>
                ) : (
                  "Sim, é aqui"
                )}
              </ActionButton>
            ) : (
              <ActionButton variant="secondary" onClick={resetLocation}>
                Ajustar localização
              </ActionButton>
            )}
          </StepCard>
        ) : null}

        {step === 1 ? (
          <StepCard
            title="Que tipo de problema é?"
            help="Escolha a opção mais próxima. Se tiver dúvidas, escolha “Outro”."
          >
            <CategoryPicker value={category} onChange={setCategory} legend="Categorias" />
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
              error={descriptionError}
              onChange={(event) => {
                setDescription(event.target.value);
                setDescriptionError(undefined);
              }}
              maxLength={2000}
              placeholder="O passeio está obstruído por vegetação, impedindo a passagem de peões. Solicito a limpeza e corte da vegetação."
            />
          </StepCard>
        ) : null}

        {step === 3 ? (
          <StepCard
            title="Fotografias ou vídeo"
            help="Ajuda a entidade a perceber o problema. É opcional."
          >
            <input
              ref={fileInputRef}
              type="file"
              className="sr-only"
              multiple
              accept={[...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES].join(",")}
              onChange={(event) => void handleFiles(event.target.files)}
            />
            <ActionButton
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || files.length >= MAX_FILES}
            >
              {uploading ? (
                <>
                  <Loader2 aria-hidden="true" className="animate-spin" /> A juntar ficheiro…
                </>
              ) : (
                <>
                  <Camera aria-hidden="true" /> Juntar fotografia ou vídeo
                </>
              )}
            </ActionButton>

            {files.length > 0 ? (
              <ul className="space-y-2">
                {files.map((file) => (
                  <li
                    key={file.path}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
                  >
                    <span className="truncate text-sm font-medium">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFile(file.path)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-semibold text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Trash2 aria-hidden="true" className="size-4" /> Remover
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            {uploadError ? (
              <StatusMessage tone="erro" title="Ficheiro não aceite">
                {uploadError}
              </StatusMessage>
            ) : null}

            <StatusMessage tone="info" title="As fotografias não são públicas">
              Os ficheiros ficam guardados de forma privada e são enviados apenas à entidade
              destinatária. Fotografias até 10 MB, vídeos até 50 MB.
            </StatusMessage>
          </StepCard>
        ) : null}

        {step === 4 ? (
          <StepCard
            title="Quer acompanhar esta ocorrência?"
            help="Não é obrigatório e nunca precisa de criar conta nem palavra-passe."
          >
            <label className="flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-4">
              <input
                type="checkbox"
                checked={wantsFollowUp}
                onChange={(event) => setWantsFollowUp(event.target.checked)}
                className="size-5 accent-[var(--color-primary)]"
              />
              <span className="text-base font-semibold">
                Sim, quero acompanhar esta ocorrência
              </span>
            </label>

            {wantsFollowUp ? (
              <>
                <p className="rounded-xl border border-border bg-secondary p-4 text-sm font-medium">
                  Os seus dados são utilizados apenas para esta ocorrência e não são publicados.
                </p>
                <TextField
                  label="Nome"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="O seu nome"
                />
                <TextField
                  label="Email"
                  type="email"
                  value={email}
                  error={emailError}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setEmailError(undefined);
                  }}
                  placeholder="nome@exemplo.pt"
                />
              </>
            ) : (
              <p className="rounded-xl border border-border bg-secondary p-4 text-sm font-medium">
                Se não fornecer dados para acompanhamento, a sua participação é completamente
                anónima.
              </p>
            )}
          </StepCard>
        ) : null}

        {step === 5 ? (
          <StepCard
            title="Confirme antes de enviar"
            help="Verifique os dados. Pode voltar atrás e corrigir."
          >
            <SummaryList
              items={[
                { label: "Categoria", value: categoryLabel(category) ?? "—" },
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
                {
                  label: "Fotografias e vídeo",
                  value:
                    files.length === 0
                      ? "Sem ficheiros"
                      : `${files.length} ficheiro${files.length > 1 ? "s" : ""}`,
                },
                {
                  label: "Acompanhamento",
                  value: wantsFollowUp
                    ? `Sim — ${name} (${email})`
                    : "Sem identificação",
                },
              ]}
            />
            <Turnstile onToken={setTurnstileToken} />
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
            ) : (
              "Enviar ocorrência"
            )}
          </ActionButton>
        ) : (
          <ActionButton variant="accent" onClick={goNext} disabled={!canContinue}>
            Continuar
          </ActionButton>
        )}

        {step > 0 ? (
          <ActionButton
            variant="secondary"
            onClick={() => setStep((current) => Math.max(current - 1, 0))}
          >
            Voltar atrás
          </ActionButton>
        ) : (
          <ActionButton asChild variant="secondary">
            <Link to="/">Cancelar</Link>
          </ActionButton>
        )}

        {step === 0 && !coords && geoState === "indisponivel" ? (
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <MapPin aria-hidden="true" className="size-4" /> Toque no mapa para indicar o local.
          </p>
        ) : null}
      </div>
    </PageShell>
  );
}
