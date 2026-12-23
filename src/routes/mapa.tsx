import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, ClientOnly, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MapPin } from "lucide-react";

import { PageShell } from "@/components/vi/PageShell";
import { canonical } from "@/lib/site";
import { ActionButton } from "@/components/vi/ActionButton";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { categoryName, topCategory } from "@/lib/categories";
import { runHousekeeping } from "@/lib/housekeeping.functions";
import { listPublicOccurrences, type PublicOccurrence } from "@/lib/public-occurrences.functions";

const OccurrencesMap = lazy(() => import("@/components/vi/OccurrencesMap"));

export const Route = createFileRoute("/mapa")({
  head: () => ({
    meta: [
      { title: "Mapa de participações — êvi" },
      {
        name: "description",
        content:
          "Veja no mapa as participações públicas comunicadas no concelho de Castelo de Vide.",
      },
      { property: "og:title", content: "Mapa de participações — êvi" },
      {
        property: "og:description",
        content: "Participações públicas comunicadas em Castelo de Vide.",
      },
    ],
    links: [canonical("/mapa")],
  }),
  component: MapaPage,
});

const MapFallback = (
  <div className="flex h-[60vh] min-h-72 w-full items-center justify-center rounded-xl border border-border bg-stone-warm/40">
    <Loader2 aria-hidden="true" className="size-5 animate-spin text-muted-foreground" />
    <span className="sr-only">A carregar o mapa…</span>
  </div>
);

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "long",
    timeZone: "Europe/Lisbon",
    year: "numeric",
  });
}

function MapaPage() {
  const fetchOccurrences = useServerFn(listPublicOccurrences);
  const [category, setCategory] = useState<string>("todas");
  const mapSection = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<{ item: PublicOccurrence; times: number } | null>(null);

  const showOnMap = (item: PublicOccurrence) => {
    setSelected((current) => ({ item, times: (current?.times ?? 0) + 1 }));
    mapSection.current?.scrollIntoView({ block: "center" });
  };

  const { data, isPending, isError } = useQuery({
    queryKey: ["public-occurrences"],
    queryFn: () => fetchOccurrences(),
  });

  // Depois de mostrar o mapa, sem esperar pela resposta
  const housekeeping = useServerFn(runHousekeeping);
  const loaded = data !== undefined;
  useEffect(() => {
    if (loaded) housekeeping({ data: { files: false } }).catch(() => undefined);
  }, [loaded, housekeeping]);

  const items = useMemo(() => {
    const all = data ?? [];
    return category === "todas"
      ? all
      : all.filter((item) => topCategory(item.category) === category);
  }, [data, category]);

  const availableCategories = useMemo(() => {
    const set = new Set((data ?? []).map((item) => topCategory(item.category)));
    return Array.from(set);
  }, [data]);

  return (
    <PageShell title="Mapa" back={{ to: "/", label: "Início" }}>
      <h1 className="text-3xl font-extrabold text-foreground">Mapa de participações</h1>
      <p className="mt-2 text-base text-muted-foreground">
        Localização, categoria, data e descrição das participações públicas dos últimos seis meses.
      </p>

      {availableCategories.length > 1 ? (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
          {["todas", ...availableCategories].map((value) => {
            const active = value === category;
            return (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setCategory(value);
                  setSelected(null);
                }}
                aria-pressed={active}
                className={`min-h-[44px] rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {value === "todas" ? "Todas" : categoryName(value)}
              </button>
            );
          })}
        </div>
      ) : null}

      <div ref={mapSection} className="mt-6">
        {isPending ? (
          MapFallback
        ) : (
          <ClientOnly fallback={MapFallback}>
            <Suspense fallback={MapFallback}>
              <OccurrencesMap items={items} selected={selected} />
            </Suspense>
          </ClientOnly>
        )}
      </div>

      {isError ? (
        <StatusMessage tone="erro" title="Não foi possível carregar o mapa" className="mt-6">
          Tente novamente dentro de momentos.
        </StatusMessage>
      ) : null}

      {!isPending && !isError && items.length === 0 ? (
        <StatusMessage tone="info" title="Ainda sem participações para mostrar" className="mt-6">
          Assim que existirem participações públicas, aparecem aqui.
        </StatusMessage>
      ) : null}

      {items.length > 0 ? (
        <ul className="mt-6 space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start gap-2">
                <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-marker" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {categoryName(item.category)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(item.createdAt)} · {item.publicId}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground">
                    {item.description}
                  </p>
                  <button
                    type="button"
                    onClick={() => showOnMap(item)}
                    aria-label={`Ver ${item.publicId} no mapa`}
                    className="mt-1 inline-flex min-h-[44px] items-center text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Ver no mapa
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <ActionButton asChild variant="accent" className="mt-6">
        <Link to="/participar">Participar</Link>
      </ActionButton>
    </PageShell>
  );
}
