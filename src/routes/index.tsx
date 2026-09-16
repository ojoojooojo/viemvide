import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin, Megaphone } from "lucide-react";

import { ActionButton } from "@/components/vi/ActionButton";
import { ViMark } from "@/components/vi/ViLogo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vi — Viu um problema? Vi." },
      {
        name: "description",
        content:
          "Comunique problemas no espaço público de Castelo de Vide. A Vi identifica a freguesia e envia a ocorrência à entidade competente.",
      },
      { property: "og:title", content: "Vi — Viu um problema? Vi." },
      {
        property: "og:description",
        content:
          "Comunique problemas no espaço público de Castelo de Vide em poucos passos.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="mx-auto flex w-full max-w-screen-sm flex-1 flex-col justify-between px-5 pb-8 pt-16">
        <div>
          <ViMark className="size-14 text-primary" />
          <h1 className="mt-6 text-5xl font-extrabold tracking-tight text-foreground">Vi</h1>
          <p className="mt-3 text-2xl font-semibold leading-snug text-foreground">
            Viu um problema? Vi.
          </p>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-muted-foreground">
            Diga onde é e o que se passa. A Vi trata do resto e envia a sua participação
            directamente à entidade destinatária, em Castelo de Vide.
          </p>
        </div>

        <div className="mt-12 space-y-3">
          <ActionButton asChild variant="accent">
            <Link to="/participar">
              <Megaphone aria-hidden="true" />
              Participar
            </Link>
          </ActionButton>
          <ActionButton asChild variant="secondary">
            <Link to="/mapa">
              <MapPin aria-hidden="true" />
              Ver mapa
            </Link>
          </ActionButton>
          <p className="pt-4 text-center text-xs leading-relaxed text-muted-foreground">
            A Vi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.
          </p>
        </div>
      </main>
    </div>
  );
}
