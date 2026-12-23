import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { ConfirmDialog, type Confirmation } from "@/components/gestao/ConfirmDialog";
import { EntityForm, type EntityDraft } from "@/components/gestao/EntityForm";
import { RoutingChanges, RoutingTable } from "@/components/gestao/RoutingTable";
import { entitiesQuery, useRefreshGestao } from "@/components/gestao/session";
import { ActionButton } from "@/components/vi/ActionButton";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { categoryName } from "@/lib/categories";
import { userMessage } from "@/lib/errors";
import {
  deleteEntity,
  saveEntity,
  setEntityActive,
  testEntityEmail,
  type Entity,
} from "@/lib/gestao.functions";
import type { Competences } from "@/lib/routing";

export const Route = createFileRoute("/gestao/entidades")({ component: EntitiesPage });

const EMPTY: EntityDraft = { name: "", email: "", categories: [], everywhere: false, parishes: [] };

function EntitiesPage() {
  const { data, isPending, error } = useQuery(entitiesQuery);
  const refresh = useRefreshGestao();
  const save = useServerFn(saveEntity);
  const setActive = useServerFn(setEntityActive);
  const remove = useServerFn(deleteEntity);
  const sendTest = useServerFn(testEntityEmail);
  /** null: fechado; "nova": adicionar; caso contrário, o id da entidade. */
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [notice, setNotice] = useState<string>();
  const top = useRef<HTMLDivElement>(null);

  const entities = useMemo(() => data?.entities ?? [], [data]);
  const parishes = data?.parishes ?? [];

  if (isPending) return <StatusMessage tone="info" title="A carregar…" />;
  if (error) {
    return (
      <StatusMessage tone="erro" title="Não foi possível carregar">
        {userMessage(error, "Recarregue a página.")}
      </StatusMessage>
    );
  }

  /** Mostra o que muda em quem recebe e só depois guarda. */
  const confirm = (
    after: Competences[],
    options: Omit<Confirmation, "details" | "run"> & { done: string; run: () => Promise<unknown> },
  ) => {
    const { done, run, ...rest } = options;
    setNotice(undefined);
    setConfirmation({
      ...rest,
      details: <RoutingChanges before={entities} after={after} parishes={parishes} />,
      run: async () => {
        await run();
        await refresh();
        setEditing(null);
        setNotice(done);
        top.current?.scrollIntoView({ block: "center" });
      },
    });
  };

  const submit = (draft: EntityDraft, current?: Entity) => {
    const next = {
      name: draft.name.trim(),
      categories: draft.categories as string[],
      parishes: draft.everywhere ? [] : draft.parishes,
    };
    const run = () => save({ data: { ...draft, ...(current ? { id: current.id } : {}) } });
    if (!current) {
      confirm(entities, {
        title: `Adicionar ${next.name}?`,
        description: `Fica em pausa, com o email ${draft.email.trim()}. Só começa a receber quando a activar.`,
        action: "Adicionar",
        done: `${next.name} foi adicionada, em pausa.`,
        run,
      });
      return;
    }
    const emailChanged = draft.email.trim() !== current.email;
    confirm(
      entities.map((entity) => (entity.id === current.id ? { ...entity, ...next } : entity)),
      {
        title: `Guardar ${next.name}?`,
        description: emailChanged
          ? `As próximas participações seguem para ${draft.email.trim()} (antes: ${current.email}). As já enviadas não mudam.`
          : "Vale para as próximas participações. As já enviadas não mudam.",
        action: "Guardar",
        done: `${next.name} foi alterada.`,
        run,
      },
    );
  };

  const toggle = (entity: Entity) =>
    confirm(
      entities.map((other) =>
        other.id === entity.id ? { ...other, active: !entity.active } : other,
      ),
      entity.active
        ? {
            title: `Pausar ${entity.name}?`,
            description: "Deixa de receber participações. Mantém o email e as competências.",
            action: "Pausar",
            done: `${entity.name} está em pausa.`,
            run: () => setActive({ data: { id: entity.id, active: false } }),
          }
        : {
            title: `Activar ${entity.name}?`,
            description: `Passa a receber as próximas participações em ${entity.email}.`,
            action: "Activar",
            done: `${entity.name} está activa.`,
            run: () => setActive({ data: { id: entity.id, active: true } }),
          },
    );

  const erase = (entity: Entity) =>
    confirm(
      entities.filter((other) => other.id !== entity.id),
      {
        title: `Eliminar ${entity.name}?`,
        description: entity.hasHistory
          ? "Apaga o email e as competências. O nome fica no histórico das participações que já recebeu. Não é possível recuperar."
          : "Apaga a entidade. Não é possível recuperar. Se for só por uns tempos, ponha-a em pausa.",
        action: "Eliminar",
        danger: true,
        done: `${entity.name} foi eliminada.`,
        run: () => remove({ data: { id: entity.id } }),
      },
    );

  const test = (entity: Entity) => {
    setNotice(undefined);
    setConfirmation({
      title: "Enviar um email de teste?",
      description: `Segue para ${entity.email}, a explicar que é um teste da êvi e que não é preciso fazer nada.`,
      action: "Enviar teste",
      run: async () => {
        await sendTest({ data: { id: entity.id } });
        setNotice(`Email de teste enviado para ${entity.email}.`);
        top.current?.scrollIntoView({ block: "center" });
      },
    });
  };

  return (
    <>
      <div ref={top} className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Entidades</h1>
        {editing === "nova" ? null : (
          <ActionButton
            className="w-auto"
            size="md"
            onClick={() => {
              setNotice(undefined);
              setEditing("nova");
            }}
          >
            Adicionar entidade
          </ActionButton>
        )}
      </div>
      {notice ? <StatusMessage tone="sucesso" title={notice} className="mt-6" /> : null}

      {editing === "nova" ? (
        <section className="mt-6 rounded-xl border-2 border-primary p-4 sm:p-6">
          <h2 className="text-2xl font-extrabold">Nova entidade</h2>
          <EntityForm
            initial={EMPTY}
            parishes={parishes}
            onCancel={() => setEditing(null)}
            onSubmit={(draft) => submit(draft)}
          />
        </section>
      ) : null}

      <ul className="mt-6 space-y-4">
        {entities.map((entity) => (
          <li key={entity.id} className="rounded-xl border border-border p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-extrabold">{entity.name}</h2>
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                  entity.active
                    ? "bg-success/10 text-success"
                    : "bg-stone-warm text-stone-warm-foreground"
                }`}
              >
                {entity.active ? "Activa" : "Em pausa"}
              </span>
            </div>
            {editing === entity.id ? (
              <EntityForm
                initial={{
                  name: entity.name,
                  email: entity.email,
                  categories: entity.categories,
                  everywhere: entity.parishes.length === 0,
                  parishes: entity.parishes,
                }}
                parishes={parishes}
                onCancel={() => setEditing(null)}
                onSubmit={(draft) => submit(draft, entity)}
              />
            ) : (
              <>
                <p className="mt-2 text-base [overflow-wrap:anywhere]">
                  {entity.email}
                  {entity.diverted ? " (o seu email, em testes)" : ""}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  <strong className="text-foreground">
                    {entity.parishes.length === 0 ? "Todo o concelho" : entity.parishes.join(", ")}:
                  </strong>{" "}
                  {entity.categories.map((id) => categoryName(id)).join(", ")}
                </p>
                <div className="mt-3 flex flex-wrap gap-x-6">
                  <TextButton
                    onClick={() => {
                      setNotice(undefined);
                      setEditing(entity.id);
                    }}
                  >
                    Alterar
                  </TextButton>
                  <TextButton onClick={() => toggle(entity)}>
                    {entity.active ? "Pausar" : "Activar"}
                  </TextButton>
                  <TextButton onClick={() => test(entity)}>Enviar teste</TextButton>
                  <TextButton onClick={() => erase(entity)} danger>
                    Eliminar
                  </TextButton>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>

      <section aria-labelledby="quem-recebe" className="mt-10">
        <h2 id="quem-recebe" className="text-2xl font-extrabold">
          Quem recebe o quê
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Se ninguém tiver a competência, a participação segue para quem recebe «Outro» em todo o
          concelho. Se houver mais do que uma entidade, recebem todas.
        </p>
        <RoutingTable entities={entities} parishes={parishes} />
      </section>

      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </>
  );
}

function TextButton({
  danger,
  ...props
}: { danger?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`min-h-[44px] text-sm font-bold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        danger ? "text-destructive" : "text-primary"
      }`}
      {...props}
    />
  );
}
