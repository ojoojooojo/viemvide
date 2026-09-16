import { createServerFn } from "@tanstack/react-start";

/**
 * Devolve a chave pública do Turnstile, se estiver configurada.
 * Sem chave, o formulário funciona normalmente e não mostra o widget.
 */
export const getTurnstileSiteKey = createServerFn({ method: "GET" }).handler(async () => {
  return { siteKey: process.env["TURNSTILE_SITE_KEY"] ?? null };
});
