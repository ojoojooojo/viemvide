import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";

import { ActionButton } from "@/components/vi/ActionButton";
import { PageShell } from "@/components/vi/PageShell";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { SummaryList } from "@/components/vi/SummaryList";
import { userMessage } from "@/lib/errors";
import { getManagedOccurrence, setOccurrenceVisibility } from "@/lib/manage.functions";

export const Route = createFileRoute("/gerir/$code")({
  head: () => ({
    meta: [
      { title: "Gerir participação — êvi" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: GerirPage,
});

function GerirPage() {
  const { code } = Route.useParams();
  const fetchOccurrence = useServerFn(getManagedOccurrence);
  const saveVisibility = useServerFn(setOccurrenceVisibility);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const { data, isPending, refetch } = useQuery({
    queryKey: ["gerir", code],
    queryFn: () => fetchOccurrence({ data: { code } }),
    retry: false,
  });

  if (isPending) {
    return (
      <PageShell title="Gerir participação">
        <StatusMessage tone="info" title="A carregar…" />
      </PageShell>
    );
  }
  if (!data) {
    return (
      <PageShell title="Gerir participação" back={{ to: "/", label: "Início" }}>
        <StatusMessage tone="erro" title="Ligação não encontrada">
          Verifique se abriu a ligação completa que recebeu por email.
        </StatusMessage>
      </PageShell>
    );
  }

  const toggle = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await saveVisibility({ data: { code, visible: !data.visible } });
      await refetch();
    } catch (cause) {
      setError(userMessage(cause, "Não foi possível guardar a alteração. Tente novamente."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell title="Gerir participação" back={{ to: "/mapa", label: "Mapa" }}>
      <h1 className="text-2xl font-bold text-foreground">{data.publicId}</h1>
      <StatusMessage
        tone={data.visible ? "info" : "aviso"}
        title={data.visible ? "Visível no mapa público" : "Oculta do mapa público"}
        className="mt-6"
      >
        {data.visible
          ? "Oculte-a se a descrição tiver dados pessoais, ofensas ou não for um problema real."
          : "A participação continua guardada. Pode voltar a mostrá-la quando quiser."}
      </StatusMessage>
      <SummaryList
        className="mt-6"
        items={[
          {
            label: "Data",
            value: new Date(data.createdAt).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" }),
          },
          { label: "Categoria", value: data.categoryLabel },
          { label: "Freguesia", value: data.parish },
          {
            label: "Descrição",
            value: <span className="whitespace-pre-wrap">{data.description}</span>,
          },
        ]}
      />
      {error ? (
        <StatusMessage tone="erro" title="Não foi possível" className="mt-6">
          {error}
        </StatusMessage>
      ) : null}
      <ActionButton
        variant={data.visible ? "accent" : "primary"}
        className="mt-6"
        disabled={busy}
        onClick={() => void toggle()}
      >
        {data.visible ? "Ocultar do mapa" : "Voltar a mostrar no mapa"}
      </ActionButton>
    </PageShell>
  );
}
