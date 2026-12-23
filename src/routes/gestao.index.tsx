import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { SelectField } from "@/components/gestao/SelectField";
import { participationsQuery } from "@/components/gestao/session";
import { StateBadge } from "@/components/gestao/StateBadge";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { categoryName, topCategory } from "@/lib/categories";
import { userMessage } from "@/lib/errors";
import type { ParticipationRow } from "@/lib/gestao.functions";

export const Route = createFileRoute("/gestao/")({ component: ParticipationsPage });

const STATES = [
  { value: "por-enviar", label: "Por enviar" },
  { value: "enviadas", label: "Enviadas" },
  { value: "encaminhadas", label: "Encaminhadas para um site" },
  { value: "ocultas", label: "Ocultas do mapa" },
];

const waiting = (item: ParticipationRow) => !item.sent && !item.external;

const unique = (values: string[]) => Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));

function ParticipationsPage() {
  const { data, isPending, error } = useQuery(participationsQuery);
  const [parish, setParish] = useState("");
  const [category, setCategory] = useState("");
  const [state, setState] = useState("");

  const all = useMemo(() => data?.items ?? [], [data]);
  const items = useMemo(
    () =>
      all
        .filter(
          (item) =>
            (!parish || item.parish === parish) &&
            (!category || topCategory(item.category) === category) &&
            (!state ||
              (state === "por-enviar" && waiting(item)) ||
              (state === "enviadas" && item.sent) ||
              (state === "encaminhadas" && item.external) ||
              (state === "ocultas" && !item.visible)),
        )
        // As que não chegaram à entidade aparecem primeiro; o resto mantém a ordem
        .sort((a, b) => Number(waiting(b)) - Number(waiting(a))),
    [all, parish, category, state],
  );

  if (isPending) return <StatusMessage tone="info" title="A carregar…" />;
  if (error) {
    return (
      <StatusMessage tone="erro" title="Não foi possível carregar">
        {userMessage(error, "Recarregue a página.")}
      </StatusMessage>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-extrabold">Participações</h1>
      {all.length === 0 ? (
        <StatusMessage tone="info" title="Ainda não há participações" className="mt-6">
          Aparecem aqui assim que alguém fizer uma.
        </StatusMessage>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 [&>:first-child]:col-span-2 sm:[&>:first-child]:col-span-1">
            <SelectField
              label="Estado"
              all="Todos"
              value={state}
              onChange={setState}
              options={STATES}
            />
            <SelectField
              label="Freguesia"
              all="Todas"
              value={parish}
              onChange={setParish}
              options={unique(all.map((item) => item.parish)).map((value) => ({
                value,
                label: value,
              }))}
            />
            <SelectField
              label="Categoria"
              all="Todas"
              value={category}
              onChange={setCategory}
              options={unique(all.map((item) => topCategory(item.category))).map((value) => ({
                value,
                label: categoryName(value),
              }))}
            />
          </div>
          <p className="mt-4 text-sm text-muted-foreground" role="status">
            {items.length === 1 ? "1 participação" : `${items.length} participações`}
            {data.truncated ? ". Só são mostradas as 1000 mais recentes." : ""}
          </p>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  to="/gestao/$id"
                  params={{ id: item.id }}
                  className="block py-4 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3"
                >
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <strong className="text-base">{item.publicId}</strong>
                    <span className="text-sm text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString("pt-PT", {
                        timeZone: "Europe/Lisbon",
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                    <StateBadge sent={item.sent} visible={item.visible} external={item.external} />
                  </span>
                  <span className="mt-1 block text-sm font-semibold">
                    {categoryName(item.category)}, {item.parish}
                  </span>
                  <span className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                    {item.description}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
