import { queryOptions, useQueryClient } from "@tanstack/react-query";

import { getManagerSession, listEntities, listParticipations } from "@/lib/gestao.functions";

export const sessionQuery = queryOptions({
  queryKey: ["gestao", "sessao"],
  queryFn: () => getManagerSession(),
  staleTime: 60_000,
});

export const participationsQuery = queryOptions({
  queryKey: ["gestao", "participacoes"],
  queryFn: () => listParticipations(),
  retry: false,
});

export const entitiesQuery = queryOptions({
  queryKey: ["gestao", "entidades"],
  queryFn: () => listEntities(),
  retry: false,
});

/** Actualiza tudo o que a gestão mostra, incluindo a sessão. */
export function useRefreshGestao() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["gestao"] });
}
