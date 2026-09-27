import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Camera, Loader2 } from "lucide-react";

import { PageShell } from "@/components/vi/PageShell";
import { ActionButton } from "@/components/vi/ActionButton";
import { StepCard } from "@/components/vi/StepProgress";
import { SummaryList } from "@/components/vi/SummaryList";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { TextAreaField } from "@/components/vi/Field";
import { supabase } from "@/integrations/supabase/client";
import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  MAX_FILES,
  MEDIA_BUCKET,
  createMediaUploadUrl,
} from "@/lib/media.functions";
import {
  getOccurrenceByToken,
  submitOccurrenceUpdate,
} from "@/lib/follow-up.functions";

export const Route = createFileRoute("/ocorrencia/$token")({
  head: () => ({
    meta: [
      { title: "Acompanhar participação — Vi" },
      {
        name: "description",
        content: "Página privada de acompanhamento de uma participação enviada através da Vi.",
      },
      { property: "og:title", content: "Acompanhar participação — Vi" },
      {
        property: "og:description",
        content: "Acompanhe em privado a participação que enviou pela Vi.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: OcorrenciaPage,
});

type UploadedFile = { path: string; type: "image" | "video"; name: string };

function OcorrenciaPage() {
  const { token } = Route.useParams();
  const fetchOccurrence = useServerFn(getOccurrenceByToken);
  const sendUpdate = useServerFn(submitOccurrenceUpdate);
  const requestUploadUrl = useServerFn(createMediaUploadUrl);

  const [draftId] = useState(() => crypto.randomUUID());
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string>();
  const [done, setDone] = useState<{ kind: string; sent: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data, isPending, isError } = useQuery({
    queryKey: ["follow-up", token],
    queryFn: () => fetchOccurrence({ data: { token } }),
    retry: false,
  });

  const handleFiles = async (selected: FileList | null) => {
    if (!selected || selected.length === 0) return;
    setActionError(undefined);
    setUploading(true);
    try {
      for (const file of Array.from(selected)) {
        if (files.length + 1 > MAX_FILES) break;
        const signed = await requestUploadUrl({
          data: { draftId, fileName: file.name, mimeType: file.type, size: file.size },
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
      setActionError(
        error instanceof Error ? error.message : "Não foi possível juntar o ficheiro.",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const runAction = async (kind: "mantem" | "resolvido" | "informacao") => {
    setBusy(kind);
    setActionError(undefined);
    try {
      const result = await sendUpdate({
        data: {
          token,
          kind,
          draftId,
          media: files.map((file) => ({ path: file.path, type: file.type })),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      setDone({ kind, sent: result.sent });
      setNote("");
      setFiles([]);
      setShowAdd(false);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a actualização. Tente novamente.",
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

  if (isError || !data) {
    return (
      <PageShell title="Acompanhamento" back={{ to: "/", label: "Início" }}>
        <StatusMessage tone="erro" title="Ligação não encontrada">
          Não conseguimos abrir esta página. Verifique se copiou a ligação completa que recebeu.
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
  const porEnviar = data.authorities.some((authority) => !authority.sent);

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
              // eslint-disable-next-line jsx-a11y/media-has-caption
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

      {data.authorities.length === 0 ? (
        <StatusMessage tone="aviso" title="Comunicação por enviar" className="mt-6">
          A participação está registada. A comunicação à entidade destinatária será enviada assim
          que o email da Vi estiver activo.
        </StatusMessage>
      ) : porEnviar ? (
        <StatusMessage tone="aviso" title="Comunicação por enviar" className="mt-6">
          A participação está registada e a comunicação será enviada assim que o email da Vi
          estiver activo.
        </StatusMessage>
      ) : (
        <StatusMessage tone="sucesso" title="Comunicação enviada" className="mt-6">
          A ocorrência foi enviada directamente à entidade destinatária.
        </StatusMessage>
      )}

      {done ? (
        <StatusMessage
          tone={done.sent ? "sucesso" : "aviso"}
          title={done.sent ? "Actualização enviada" : "Actualização registada"}
          className="mt-6"
        >
          {done.sent
            ? "A sua declaração foi enviada directamente à entidade destinatária."
            : "A sua declaração ficou registada, mas a comunicação à entidade ainda não foi enviada. Fica guardada e será enviada mais tarde."}
        </StatusMessage>
      ) : null}

      {actionError ? (
        <StatusMessage tone="erro" title="Não foi possível" className="mt-6">
          {actionError}
        </StatusMessage>
      ) : null}

      <StepCard
        className="mt-6"
        title="Quer dizer alguma coisa sobre esta ocorrência?"
        help="O que indicar aqui é enviado à entidade como declaração sua. A Vi não verifica nem confirma o estado da ocorrência."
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
              <p className="text-sm text-muted-foreground">
                {files.length} ficheiro{files.length > 1 ? "s" : ""} pronto
                {files.length > 1 ? "s" : ""} a enviar.
              </p>
            ) : null}

            <ActionButton
              variant="primary"
              onClick={() => void runAction("informacao")}
              disabled={
                busy !== null || uploading || (note.trim() === "" && files.length === 0)
              }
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
