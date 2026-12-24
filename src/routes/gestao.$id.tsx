import { Suspense, lazy, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClientOnly, Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft } from "lucide-react";

import { ConfirmDialog, type Confirmation } from "@/components/gestao/ConfirmDialog";
import { useRefreshGestao } from "@/components/gestao/session";
import { StateBadge } from "@/components/gestao/StateBadge";
import { CopyDetails } from "@/components/vi/ExternalNotice";
import { ActionButton } from "@/components/vi/ActionButton";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { SummaryList } from "@/components/vi/SummaryList";
import { categoryName } from "@/lib/categories";
import { userMessage } from "@/lib/errors";
import {
  deleteParticipation,
  erasePersonalData,
  getParticipation,
  resendParticipation,
  setParticipationVisible,
} from "@/lib/gestao.functions";

const LocationMap = lazy(() => import("@/components/vi/LocationMap"));

export const Route = createFileRoute("/gestao/$id")({ component: ParticipationPage });

const formatDate = (value: string) =>
  new Date(value).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" });

function ParticipationPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const refresh = useRefreshGestao();
  const load = useServerFn(getParticipation);
  const setVisible = useServerFn(setParticipationVisible);
  const resend = useServerFn(resendParticipation);
  const erase = useServerFn(erasePersonalData);
  const remove = useServerFn(deleteParticipation);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "sucesso" | "erro"; title: string }>();

  const { data, isPending, error } = useQuery({
    queryKey: ["gestao", "participacao", id],
    queryFn: () => load({ data: { id } }),
    retry: false,
  });

  const act = async (task: () => Promise<{ tone: "sucesso" | "erro"; title: string }>) => {
    setBusy(true);
    setNotice(undefined);
    try {
      setNotice(await task());
      await refresh();
    } catch (cause) {
      setNotice({
        tone: "erro",
        title: userMessage(cause, "Não foi possível guardar a alteração. Tente novamente."),
      });
    } finally {
      setBusy(false);
    }
  };

  const back = (
    <Link
      to="/gestao"
      className="mb-4 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      Participações
    </Link>
  );

  if (isPending) return <StatusMessage tone="info" title="A carregar…" />;
  if (error) {
    return (
      <>
        {back}
        <StatusMessage tone="erro" title="Não foi possível abrir">
          {userMessage(error, "Recarregue a página.")}
        </StatusMessage>
      </>
    );
  }

  const hasPerson = Boolean(data.participantName || data.participantEmail);

  return (
    <>
      {back}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-extrabold">{data.publicId}</h1>
        <StateBadge sent={data.sent} visible={data.visible} external={data.external} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <SummaryList
            items={[
              { label: "Data", value: formatDate(data.createdAt) },
              { label: "Categoria", value: categoryName(data.category) },
              { label: "Freguesia", value: data.parish },
              {
                label: "Descrição",
                value: (
                  <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {data.description}
                  </span>
                ),
              },
              {
                label: "Participante",
                value: hasPerson ? (
                  <span className="[overflow-wrap:anywhere]">
                    {data.participantName}
                    {data.participantName && data.participantEmail ? <br /> : null}
                    {data.participantEmail}
                  </span>
                ) : (
                  "Anónimo"
                ),
              },
            ]}
          />
          <ClientOnly>
            <Suspense>
              <LocationMap value={data} interactive={false} />
            </Suspense>
          </ClientOnly>
          <a
            href={`https://www.openstreetmap.org/?mlat=${data.latitude}&mlon=${data.longitude}#map=18/${data.latitude}/${data.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center font-semibold text-primary underline underline-offset-4"
          >
            Abrir num mapa maior
          </a>
          {data.media.length > 0 ? (
            <section aria-label="Fotografias e vídeos" className="grid gap-3 sm:grid-cols-2">
              {data.media.map((file, index) =>
                file.type === "video" ? (
                  <video key={file.url} src={file.url} controls className="w-full rounded-xl" />
                ) : (
                  <a key={file.url} href={file.url} target="_blank" rel="noreferrer">
                    <img
                      src={file.url}
                      alt={`Fotografia ${index + 1} de ${data.publicId}`}
                      className="w-full rounded-xl"
                    />
                  </a>
                ),
              )}
            </section>
          ) : null}
        </div>

        <div className="space-y-6">
          <section aria-labelledby="envios">
            <h2 id="envios" className="text-xl font-extrabold">
              Envio às entidades
            </h2>
            {data.external ? (
              <p className="mt-2 text-sm">
                A êvi não enviou nada. A pessoa foi encaminhada para os contactos da entidade (
                {data.external}).
              </p>
            ) : data.deliveries.length === 0 ? (
              <p className="mt-2 text-sm">Ainda não foi enviada a nenhuma entidade.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {data.deliveries.map((delivery) => (
                  <li key={delivery.name} className="py-3 text-sm">
                    <strong className="block text-base">
                      {delivery.name}
                      {delivery.copy ? " (cópia)" : ""}
                    </strong>
                    {delivery.sentAt ? (
                      `Enviada em ${formatDate(delivery.sentAt)}`
                    ) : (
                      <span className="text-destructive [overflow-wrap:anywhere]">
                        Por enviar{delivery.error ? `: ${delivery.error}` : ""}
                      </span>
                    )}
                    {delivery.message ? (
                      <details className="mt-1">
                        <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          {delivery.sentAt ? "Ver o email enviado" : "Ver o email que falhou"}
                        </summary>
                        <pre className="mb-3 mt-1 max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border bg-secondary p-4 font-sans text-sm [overflow-wrap:anywhere]">
                          {delivery.message}
                        </pre>
                        <CopyDetails
                          text={delivery.message}
                          label="Copiar o texto"
                          done="Texto do email copiado"
                        />
                      </details>
                    ) : (
                      <p className="mt-1 text-muted-foreground">O texto do email já foi apagado.</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {notice ? <StatusMessage tone={notice.tone} title={notice.title} /> : null}

          <div className="space-y-3">
            <ActionButton
              variant={data.sent || data.external ? "secondary" : "primary"}
              disabled={busy || data.sent || data.external !== null}
              onClick={() =>
                void act(async () => {
                  const { sent } = await resend({ data: { id } });
                  return sent
                    ? { tone: "sucesso", title: "Enviada à entidade." }
                    : { tone: "erro", title: "O envio voltou a falhar. O motivo está em cima." };
                })
              }
            >
              Repetir o envio
            </ActionButton>
            {data.external ? (
              <Reason>Não se aplica: esta entidade só recebe pelos seus próprios meios.</Reason>
            ) : data.sent ? (
              <Reason>Já foi enviada. Só é preciso repetir se um envio falhar.</Reason>
            ) : null}
            <ActionButton
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await setVisible({ data: { id, visible: !data.visible } });
                  return {
                    tone: "sucesso",
                    title: data.visible ? "Já não aparece no mapa." : "Voltou a aparecer no mapa.",
                  };
                })
              }
            >
              {data.visible ? "Ocultar do mapa" : "Voltar a mostrar no mapa"}
            </ActionButton>
            <ActionButton
              variant="dangerOutline"
              disabled={busy || !hasPerson}
              onClick={() =>
                setConfirmation({
                  title: "Apagar os dados pessoais?",
                  description:
                    "Apaga o nome, o email e as cópias dos emails enviados. A participação fica anónima. A descrição e as fotografias mantêm-se, e a entidade continua com o email que já recebeu. Não é possível recuperar.",
                  action: "Apagar dados pessoais",
                  danger: true,
                  run: async () => {
                    await erase({ data: { id } });
                    await refresh();
                  },
                })
              }
            >
              Apagar dados pessoais
            </ActionButton>
            {hasPerson ? null : <Reason>É anónima: não há nome nem email para apagar.</Reason>}
            <ActionButton
              variant="dangerOutline"
              disabled={busy}
              onClick={() =>
                setConfirmation({
                  title: `Apagar ${data.publicId}?`,
                  description:
                    "Apaga a participação, as fotografias e o registo dos envios. Não é possível recuperar. Se só não quer que apareça no mapa, oculte-a.",
                  action: "Apagar de vez",
                  typeToConfirm: data.publicId,
                  danger: true,
                  run: async () => {
                    await remove({ data: { id, publicId: data.publicId } });
                    await navigate({ to: "/gestao", replace: true });
                    await refresh();
                  },
                })
              }
            >
              Apagar participação
            </ActionButton>
          </div>
        </div>
      </div>
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </>
  );
}

/** Explica porque é que o botão de cima não está disponível. */
function Reason({ children }: { children: React.ReactNode }) {
  return <p className="pb-2 text-sm text-muted-foreground">{children}</p>;
}
