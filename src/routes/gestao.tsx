import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { entitiesQuery, sessionQuery } from "@/components/gestao/session";
import { ActionButton } from "@/components/vi/ActionButton";
import { PageShell } from "@/components/vi/PageShell";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { StepCard } from "@/components/vi/StepProgress";
import { Turnstile } from "@/components/vi/Turnstile";
import { userMessage } from "@/lib/errors";
import { enter, leave, requestEntry } from "@/lib/gestao.functions";

export const Route = createFileRoute("/gestao")({
  head: () => ({
    meta: [
      { title: "Gestão — êvi" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: GestaoLayout,
});

function GestaoLayout() {
  const client = useQueryClient();
  const startSession = useServerFn(enter);
  const [entering, setEntering] = useState(true);
  const [linkFailed, setLinkFailed] = useState(false);
  const started = useRef(false);

  // A ligação do email traz o código depois do "#": usa-se e tira-se do endereço
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = /^#entrar=(.+)$/.exec(window.location.hash)?.[1];
    if (!token) {
      setEntering(false);
      return;
    }
    window.history.replaceState(window.history.state, "", window.location.pathname);
    startSession({ data: { token } })
      .then((session) => {
        client.setQueryData(sessionQuery.queryKey, session);
        setLinkFailed(!session.active);
      })
      .catch(() => setLinkFailed(true))
      .finally(() => setEntering(false));
  }, [client, startSession]);

  const session = useQuery({ ...sessionQuery, enabled: !entering });

  if (entering || session.isPending) {
    return (
      <PageShell title="Gestão">
        <StatusMessage tone="info" title="A carregar…" />
      </PageShell>
    );
  }
  if (session.isError) {
    return (
      <PageShell title="Gestão">
        <StatusMessage tone="erro" title="Não foi possível abrir a gestão">
          Verifique a ligação à internet e recarregue a página.
        </StatusMessage>
      </PageShell>
    );
  }
  if (!session.data.active) {
    return (
      <PageShell title="Gestão">
        <EntryCard linkFailed={linkFailed} />
      </PageShell>
    );
  }
  return <Workspace />;
}

function EntryCard({ linkFailed }: { linkFailed: boolean }) {
  const request = useServerFn(requestEntry);
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"inicio" | "a-enviar" | "enviado">("inicio");
  const [error, setError] = useState<string>();

  const send = async () => {
    setState("a-enviar");
    setError(undefined);
    try {
      await request({ data: { turnstileToken: token ?? undefined } });
      setState("enviado");
    } catch (cause) {
      setError(userMessage(cause, "Não foi possível enviar o email. Tente novamente."));
      setState("inicio");
    }
    // Cada verificação só serve uma vez
    setToken(null);
    setAttempt((value) => value + 1);
  };

  if (state === "enviado") {
    return (
      <StepCard title="Veja o seu email">
        <p>
          Enviámos uma ligação de entrada para o email de quem gere a êvi. Funciona durante 15
          minutos. Abra-a neste aparelho.
        </p>
        <ActionButton variant="secondary" onClick={() => setState("inicio")}>
          Não recebi, pedir outra
        </ActionButton>
      </StepCard>
    );
  }
  return (
    <StepCard
      title="Gestão da êvi"
      help="Área reservada a quem gere a êvi. Para entrar, peça uma ligação por email."
    >
      {linkFailed ? (
        <StatusMessage tone="aviso" title="Esta ligação já não funciona">
          Passaram mais de 15 minutos ou não foi aberta completa. Peça outra.
        </StatusMessage>
      ) : null}
      <Turnstile key={attempt} onToken={setToken} />
      {error ? (
        <StatusMessage tone="erro" title="Não foi possível">
          {error}
        </StatusMessage>
      ) : null}
      <ActionButton disabled={state === "a-enviar"} onClick={() => void send()}>
        {state === "a-enviar" ? "A enviar…" : "Enviar ligação de entrada"}
      </ActionButton>
    </StepCard>
  );
}

const TAB =
  "inline-flex min-h-[48px] items-center border-b-4 border-transparent px-1 text-base font-bold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Workspace() {
  const client = useQueryClient();
  const endSession = useServerFn(leave);
  const { data, error } = useQuery(entitiesQuery);
  // Se a sessão terminou entretanto, volta ao pedido de entrada
  useEffect(() => {
    if (error) void client.invalidateQueries({ queryKey: sessionQuery.queryKey });
  }, [client, error]);
  const diverted = (data?.entities ?? []).filter((entity) => entity.active && entity.diverted);

  const exit = async () => {
    await endSession();
    client.setQueryData(sessionQuery.queryKey, { active: false });
    client.removeQueries({
      queryKey: ["gestao"],
      predicate: (query) => query.queryKey[1] !== sessionQuery.queryKey[1],
    });
  };

  return (
    <PageShell title="Gestão" wide>
      <nav
        aria-label="Gestão"
        className="mb-6 flex items-center gap-6 border-b border-border sm:gap-8"
      >
        <Link
          to="/gestao"
          activeOptions={{ exact: true }}
          activeProps={{ className: "!border-flag !text-foreground" }}
          className={TAB}
        >
          Participações
        </Link>
        <Link
          to="/gestao/entidades"
          activeProps={{ className: "!border-flag !text-foreground" }}
          className={TAB}
        >
          Entidades
        </Link>
        <button
          type="button"
          onClick={() => void exit()}
          className="ml-auto min-h-[48px] px-1 text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Sair
        </button>
      </nav>
      {diverted.length > 0 ? (
        <StatusMessage
          tone="aviso"
          title={`Em testes: ${diverted.length === 1 ? "1 entidade recebe" : `${diverted.length} entidades recebem`} no seu email`}
          className="mb-6"
        >
          As participações seguem para {data?.ownEmail} e não chegam às entidades. Para as enviar,
          altere os emails em Entidades.
        </StatusMessage>
      ) : null}
      <Outlet />
    </PageShell>
  );
}
