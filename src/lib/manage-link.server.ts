/**
 * Ligação de gestão de uma ocorrência: "<id>.<assinatura>". A assinatura só pode
 * ser criada no servidor, por isso não é preciso login nem guardar nada na base
 * de dados.
 */
const encoder = new TextEncoder();

async function signingKey() {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("Serviço temporariamente indisponível.");
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

const messageFor = (id: string) => encoder.encode(`vi:gerir:${id}`);

export async function createManageCode(id: string): Promise<string> {
  const signature = await crypto.subtle.sign("HMAC", await signingKey(), messageFor(id));
  const hex = Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, "0"));
  return `${id}.${hex.join("")}`;
}

/** Devolve o id da ocorrência, ou null se a ligação não for válida. */
export async function readManageCode(code: string): Promise<string | null> {
  const match = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([0-9a-f]{64})$/.exec(code);
  if (!match) return null;
  const [, id, hex] = match as unknown as [string, string, string];
  const signature = Uint8Array.from(hex.match(/../g)!, (pair) => parseInt(pair, 16));
  const valid = await crypto.subtle.verify("HMAC", await signingKey(), signature, messageFor(id));
  return valid ? id : null;
}
