import { sign, verify } from "@/lib/signing.server";

/**
 * Ligação de gestão de uma ocorrência: "<id>.<assinatura>". A assinatura só pode
 * ser criada no servidor, por isso não é preciso login nem guardar nada na base
 * de dados.
 */
const messageFor = (id: string) => `vi:gerir:${id}`;

export async function createManageCode(id: string): Promise<string> {
  return `${id}.${await sign(messageFor(id))}`;
}

/** Devolve o id da ocorrência, ou null se a ligação não for válida. */
export async function readManageCode(code: string): Promise<string | null> {
  const match = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([0-9a-f]{64})$/.exec(code);
  if (!match) return null;
  const [, id, hex] = match as unknown as [string, string, string];
  return (await verify(messageFor(id), hex)) ? id : null;
}
