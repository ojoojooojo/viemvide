import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";

import { PageShell } from "@/components/vi/PageShell";
import { ActionButton } from "@/components/vi/ActionButton";
import { StatusMessage } from "@/components/vi/StatusMessage";

export const Route = createFileRoute("/mapa")({
  head: () => ({
    meta: [
      { title: "Mapa de participações — Vi" },
      {
        name: "description",
        content:
          "Veja no mapa as participações públicas comunicadas no concelho de Castelo de Vide.",
      },
      { property: "og:title", content: "Mapa de participações — Vi" },
      {
        property: "og:description",
        content: "Participações públicas comunicadas em Castelo de Vide.",
      },
    ],
  }),
  component: MapaPage,
});

function MapaPage() {
  return (
    <PageShell title="Mapa" back={{ to: "/", label: "Início" }}>
      <h1 className="text-2xl font-bold text-foreground">Mapa de participações</h1>
      <p className="mt-2 text-base text-muted-foreground">
        Localização, categoria, data e descrição das participações públicas do concelho.
      </p>

      <div
        role="img"
        aria-label="Mapa ainda indisponível"
        className="mt-6 flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-stone-warm/40 p-6 text-center"
      >
        <MapPin aria-hidden="true" className="size-8 text-muted-foreground" />
        <p className="text-sm font-medium text-muted-foreground">
          O mapa será activado numa fase seguinte.
        </p>
      </div>

      <StatusMessage tone="info" title="Ainda sem participações para mostrar" className="mt-6">
        Assim que existirem participações públicas, aparecem aqui.
      </StatusMessage>

      <ActionButton asChild variant="accent" className="mt-6">
        <Link to="/participar">Participar</Link>
      </ActionButton>
    </PageShell>
  );
}
