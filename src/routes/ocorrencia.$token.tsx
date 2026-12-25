import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { IN_TESTING } from "@/lib/site";
import { PageShell } from "@/components/vi/PageShell";
import { ActionButton } from "@/components/vi/ActionButton";
import { StepCard } from "@/components/vi/StepProgress";
import { SummaryList } from "@/components/vi/SummaryList";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { TextAreaField } from "@/components/vi/Field";
import { MediaPicker } from "@/components/vi/MediaPicker";
import { useMediaUpload } from "@/hooks/use-media-upload";
import { userMessage } from "@/lib/errors";
import { getOccurrenceByToken, submitOccurrenceUpdate } from "@/lib/follow-up.functions";

export const Route = createFileRoute("/ocorrencia/$token")({
  head: () => ({
    meta: [
      { title: "Acompanhar participação — êvi" },
      {
        name: "description",
        content: "Página privada de acompanhamento de uma participação enviada através da êvi.",
      },
      { property: "og:title", content: "Acompanhar participação — êvi" },
      {
        property: "og:description",
        content: "Acompanhe em privado a participação que enviou pela êvi.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: OcorrenciaPage,
});

function OcorrenciaPage() {
  const { token } = Route.useParams();
  const fetchOccurrence = useServerFn(getOccurrenceByToken);
  const sendUpdate = useServerFn(submitOccurrenceUpdate);

  const [draftId] = useState(() => crypto.randomUUID());
  const [note, setNote] = useState("");
  const media = useMediaUpload(draftId);
  const { files, uploading } = media;
  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string>();
  const [done, setDone] = useState<{ sent: boolean; mediaFailed: number } | null>(null);

  const {
    data,
    error: loadError,
    isPending,
    refetch,
  } = useQuery({
    queryKey: ["follow-up", token],
    queryFn: () => fetchOccurrence({ data: { token } }),
    retry: false,
  });

  const runAction = async (kind: "mantem" | "resolvido" | "informacao") => {
    setBusy(kind);
    setActionError(undefined);
    setDone(null);
    try {
      const result = await sendUpdate({
        data: {
          token,
          kind,
          draftId,
          media: files.map((file) => ({ path: file.path })),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      setDone(result);
      setNote("");
      media.reset();
      setShowAdd(false);
      void refetch();
    } catch (error) {
      setActionError(
        userMessage(error, "Não foi possível enviar a actualização. Tente novamente."),
      );
    } finally {
      setBusy(null);
    }
  };

  if (isPending) {
    return (
      <PageShell title="Acompanhamento" back={{ to: "/", label: "Início" }}>
        <StatusMessage tone="info" title="A carregar a sua participação…" />
      </PageShell>
    );
  }

  if (!data) {
    return (
      <PageShell title="Acompanhamento" back={{ to: "/", label: "Início" }}>
        <StatusMessage tone="erro" title="Não foi possível abrir a participação">
          {userMessage(
            loadError,
            "Não conseguimos abrir esta página. Verifique se copiou a ligação completa que recebeu.",
          )}
        </StatusMessage>
        <ActionButton asChild variant="secondary" className="mt-6">
          <Link to="/">Voltar ao início</Link>
        </ActionButton>
      </PageShell>
    );
  }

  const dataHora = new Date(data.createdAt).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
  });
  const mapUrl = `https://www.openstreetmap.org/?mlat=${data.latitude}&mlon=${data.longitude}#map=18/${data.latitude}/${data.longitude}`;
  const porEnviar =
    data.authorities.length === 0 || data.authorities.some((authority) => !authority.sent);

  return (
    <PageShell title="Acompanhamento" back={{ to: "/", label: "Início" }}>
      <h1 className="text-2xl font-bold text-foreground">A sua participação</h1>
      <p className="mt-2 text-base text-muted-foreground">
        Esta página é privada. Só quem tem esta ligação a consegue ver. Não a partilhe.
      </p>

      <p className="mt-6 text-sm text-muted-foreground">Identificador</p>
      <p className="font-display text-4xl font-extrabold tracking-tight">{data.publicId}</p>

      <SummaryList
        className="mt-6"
        items={[
          { label: "Data", value: dataHora },
          { label: "Categoria", value: data.categoryLabel },
          { label: "Freguesia", value: data.parish },
          {
            label: "Localização",
            value: (
              <a className="underline" href={mapUrl} target="_blank" rel="noreferrer">
                {data.latitude.toFixed(5)}, {data.longitude.toFixed(5)} — ver no mapa
              </a>
            ),
          },
          {
            label: "Descrição",
            value: <span className="whitespace-pre-wrap">{data.description}</span>,
          },
          {
            label: "Entidade destinatária",
            value:
              data.authorities.length > 0
                ? data.authorities.map((authority) => authority.name).join(", ")
                : "—",
          },
        ]}
      />

      {data.media.length > 0 ? (
        <div className="mt-6 space-y-3">
          <h2 className="text-lg font-bold">Fotografias e vídeo</h2>
          {data.media.map((item) =>
            item.type === "video" ? (
              <video key={item.url} src={item.url} controls className="w-full rounded-xl" />
            ) : (
              <img
                key={item.url}
                src={item.url}
                alt="Fotografia enviada com a participação"
                className="w-full rounded-xl"
                loading="lazy"
              />
            ),
          )}
        </div>
      ) : null}

      {IN_TESTING ? (
        <StatusMessage
          tone="aviso"
          title="Participação registada em modo de teste"
          className="mt-6"
        >
          A entidade não a recebeu. Se o problema for real, contacte-a directamente.
        </StatusMessage>
      ) : porEnviar ? (
        <StatusMessage tone="aviso" title="Comunicação por enviar" className="mt-6">
          A participação está registada, mas ainda não chegou à entidade destinatária. A êvi volta a
          tentar.
        </StatusMessage>
      ) : (
        <StatusMessage tone="sucesso" title="Comunicação enviada" className="mt-6">
          A participação foi enviada directamente à entidade destinatária.
        </StatusMessage>
      )}

      {done ? (
        <StatusMessage
          tone={done.sent ? "sucesso" : "aviso"}
          title={
            !done.sent
              ? "Actualização por enviar"
              : IN_TESTING
                ? "Actualização registada em modo de teste"
                : "Actualização enviada"
          }
          className="mt-6"
        >
          {done.sent && IN_TESTING
            ? "A entidade não a recebeu."
            : done.sent
              ? "A sua declaração foi enviada directamente à entidade destinatária."
              : "Não foi possível enviar a sua declaração à entidade. Tente novamente mais tarde."}
          {done.mediaFailed > 0 ? " Alguns ficheiros não puderam ser juntos." : ""}
        </StatusMessage>
      ) : null}

      {actionError ? (
        <StatusMessage tone="erro" title="Não foi possível" className="mt-6">
          {actionError}
        </StatusMessage>
      ) : null}

      <StepCard
        className="mt-6"
        title="Quer dizer alguma coisa sobre esta participação?"
        help="O que indicar aqui é enviado à entidade como declaração sua, com o seu nome e email se os tiver dado. A êvi não verifica nem confirma se o problema se mantém."
      >
        <ActionButton
          variant="primary"
          onClick={() => void runAction("mantem")}
          disabled={busy !== null}
        >
          {busy === "mantem" ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" /> A enviar…
            </>
          ) : (
            "A situação mantém-se"
          )}
        </ActionButton>

        <ActionButton
          variant="accent"
          onClick={() => void runAction("resolvido")}
          disabled={busy !== null}
        >
          {busy === "resolvido" ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" /> A enviar…
            </>
          ) : (
            "Considero a situação resolvida"
          )}
        </ActionButton>

        {showAdd ? (
          <>
            <TextAreaField
              label="Informação adicional"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={2000}
              placeholder="O que mudou desde que participou?"
            />

            <MediaPicker media={media} />

            <ActionButton
              variant="primary"
              onClick={() => void runAction("informacao")}
              disabled={busy !== null || uploading || (note.trim() === "" && files.length === 0)}
            >
              {busy === "informacao" ? (
                <>
                  <Loader2 aria-hidden="true" className="animate-spin" /> A enviar…
                </>
              ) : (
                "Enviar informação adicional"
              )}
            </ActionButton>
          </>
        ) : (
          <ActionButton variant="secondary" onClick={() => setShowAdd(true)}>
            Adicionar informação
          </ActionButton>
        )}
      </StepCard>
    </PageShell>
  );
}
