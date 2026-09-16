import { createFileRoute } from "@tanstack/react-router";

import { PageShell } from "@/components/vi/PageShell";
import { SummaryList } from "@/components/vi/SummaryList";
import { StatusMessage } from "@/components/vi/StatusMessage";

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
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OcorrenciaPage,
});

function OcorrenciaPage() {
  const { token } = Route.useParams();

  return (
    <PageShell title="Acompanhamento" back={{ to: "/", label: "Início" }}>
      <h1 className="text-2xl font-bold text-foreground">A sua participação</h1>
      <p className="mt-2 text-base text-muted-foreground">
        Esta página é privada. Só quem tem esta ligação a consegue ver.
      </p>

      <SummaryList
        className="mt-6"
        items={[
          { label: "Identificador", value: "—" },
          { label: "Categoria", value: "—" },
          { label: "Localização", value: "—" },
          { label: "Data", value: "—" },
          { label: "Descrição", value: "—" },
        ]}
      />

      <StatusMessage tone="aviso" title="Página ainda sem dados" className="mt-6">
        A ligação aos dados será feita numa fase seguinte. Ligação recebida com o código{" "}
        <span className="font-mono">{token}</span>.
      </StatusMessage>
    </PageShell>
  );
}
