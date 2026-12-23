import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin, Megaphone } from "lucide-react";

import { ActionButton } from "@/components/vi/ActionButton";
import { EmergencyNotice } from "@/components/vi/EmergencyNotice";
import { canonical } from "@/lib/site";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "êvi em Castelo de Vide" },
      {
        name: "description",
        content:
          "Comunique problemas no espaço público de Castelo de Vide. A êvi identifica a freguesia e envia a participação directamente à entidade responsável.",
      },
      { property: "og:type", content: "website" },
      { property: "og:title", content: "êvi em Castelo de Vide" },
      {
        property: "og:description",
        content:
          "Comunique problemas no espaço público de Castelo de Vide, em segundos. Simples, sem registo e independente.",
      },
      { name: "twitter:title", content: "êvi em Castelo de Vide" },
      {
        name: "twitter:description",
        content: "Comunique problemas no espaço público de Castelo de Vide, em segundos.",
      },
    ],
    links: [canonical("/")],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="mx-auto w-full max-w-screen-sm flex-1">
        {/* 1. Hero */}
        <div className="px-5 pb-10 pt-16">
          <h1 className="text-foreground">
            <span className="block text-7xl font-extrabold tracking-tight text-primary">êvi</span>{" "}
            <span className="mt-1 block text-lg font-semibold">em Castelo de Vide</span>
          </h1>
          <p className="mt-8 text-2xl font-semibold leading-snug text-foreground">
            Viu um problema? êvi
          </p>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Comunique problemas no espaço público de Castelo de Vide, em segundos.
          </p>

          <div className="mt-8 space-y-3">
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
          </div>
          <EmergencyNotice className="mt-6" />
        </div>

        {/* 2. O que é a êvi? */}
        <section
          aria-labelledby="o-que-e-a-vi"
          className="border-t border-border bg-card px-5 py-10"
        >
          <h2 id="o-que-e-a-vi" className="text-xl font-bold tracking-tight text-foreground">
            O que é a êvi?
          </h2>
          <p className="mt-4 text-base leading-relaxed text-foreground">
            A êvi é uma forma simples de comunicar problemas no espaço público — iluminação
            avariada, lixo na rua, calçada danificada — directamente às entidades responsáveis.
          </p>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Diga onde está e o que se passa. A êvi identifica a freguesia e envia a sua participação
            à entidade competente. Não tem de saber quem trata do assunto.
          </p>
        </section>

        {/* 3. Como funciona? */}
        <section
          aria-labelledby="como-funciona"
          className="border-t border-border bg-background px-5 py-10"
        >
          <h2 id="como-funciona" className="text-xl font-bold tracking-tight text-foreground">
            Como funciona?
          </h2>
          <ol className="mt-5 space-y-4">
            {[
              <>Indica onde está o problema.</>,
              <>Escolhe a categoria e descreve o que se passa.</>,
              <>A êvi envia a participação directamente à entidade responsável.</>,
              <>Se quiser, acompanha a situação através de uma ligação privada.</>,
            ].map((step, index) => (
              <li key={index} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
                >
                  {index + 1}
                </span>
                <p className="pt-0.5 text-base leading-relaxed text-foreground">{step}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* 4. Privacidade */}
        <section
          aria-labelledby="privacidade"
          className="border-t border-border bg-lime-wash px-5 py-10"
        >
          <h2 id="privacidade" className="text-xl font-bold tracking-tight text-foreground">
            Privacidade
          </h2>
          <ul className="mt-5 space-y-4 text-base leading-relaxed text-foreground">
            <li className="flex gap-3">
              <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
              <span>
                Se não pedir para acompanhar, não pedimos nem guardamos a sua identificação.
              </span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
              <span>
                Só se pedir para acompanhar é que fornece nome e email. Os seus dados são utilizados
                apenas para essa participação e não são publicados.
              </span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
              <span>
                Os dados pessoais nunca aparecem no mapa público. O mapa mostra a categoria, a
                descrição, a data e o local.
              </span>
            </li>
          </ul>
        </section>

        {/* 5. Independência */}
        <section
          aria-labelledby="independencia"
          className="border-t border-border bg-background px-5 py-10"
        >
          <h2 id="independencia" className="text-xl font-bold tracking-tight text-foreground">
            Independência
          </h2>
          <p className="mt-4 text-base leading-relaxed text-foreground">
            A êvi é um projecto independente. Não é um canal oficial da autarquia nem substitui os
            canais oficiais do município.
          </p>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            É uma ferramenta cívica que envia as participações directamente às entidades
            responsáveis.
          </p>
        </section>

        {/* 6. CTAs de fecho */}
        <section
          aria-label="Participar ou ver o mapa"
          className="border-t border-border bg-card px-5 py-10"
        >
          <div className="space-y-3">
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
          </div>
          <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
            A êvi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.{" "}
            <Link to="/privacidade" className="font-semibold underline">
              Política de privacidade
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
