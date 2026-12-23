import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";

import { sign, verify } from "@/lib/signing.server";
import { CONTACT_EMAIL } from "@/lib/site";

/**
 * Entrada na gestão, sem palavra-passe. A ligação vai sempre para o email de quem
 * gere a êvi e dura 15 minutos; a sessão dura 12 horas. O email faz parte da
 * assinatura: mudar VI_ADMIN_EMAIL termina todas as sessões e ligações.
 */
const LINK_MINUTES = 15;
const SESSION_HOURS = 12;
/** Pedidos seguidos dão a mesma ligação, por isso o Resend não repete o email. */
const REQUEST_WINDOW = 2 * 60 * 1000;
const COOKIE = "__Host-evi_gestao";
const COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: "strict", path: "/" } as const;

export const SESSION_ENDED = "A sessão terminou. Entre novamente.";

export function managerEmail() {
  return process.env["VI_ADMIN_EMAIL"] ?? CONTACT_EMAIL;
}

const messageFor = (use: "entrar" | "sessao", expires: number) =>
  `evi:gestao:${use}:${managerEmail()}:${expires}`;

async function createToken(use: "entrar" | "sessao", expires: number) {
  return `${expires}.${await sign(messageFor(use, expires))}`;
}

async function isValid(use: "entrar" | "sessao", token: string | undefined) {
  const match = /^(\d{13})\.([0-9a-f]{64})$/.exec(token ?? "");
  if (!match) return false;
  const expires = Number(match[1]);
  return expires > Date.now() && (await verify(messageFor(use, expires), match[2]!));
}

export async function createEntryToken() {
  const windowEnd = (Math.floor(Date.now() / REQUEST_WINDOW) + 1) * REQUEST_WINDOW;
  return createToken("entrar", windowEnd + LINK_MINUTES * 60 * 1000);
}

export async function startSession(entryToken: string): Promise<boolean> {
  if (!(await isValid("entrar", entryToken))) return false;
  const maxAge = SESSION_HOURS * 60 * 60;
  const token = await createToken("sessao", Date.now() + maxAge * 1000);
  setCookie(COOKIE, token, { ...COOKIE_OPTIONS, maxAge });
  return true;
}

export function endSession() {
  deleteCookie(COOKIE, COOKIE_OPTIONS);
}

export async function hasSession() {
  return isValid("sessao", getCookie(COOKIE));
}
