/**
 * Verificação do Cloudflare Turnstile.
 *
 * Enquanto as chaves não estiverem configuradas (TURNSTILE_SITE_KEY e
 * TURNSTILE_SECRET_KEY), a verificação é ignorada para não bloquear o envio.
 * Assim que a chave secreta existir, todos os envios passam a ser validados.
 */
export async function verifyTurnstile(token: string | undefined | null) {
  const secret = process.env["TURNSTILE_SECRET_KEY"];
  if (!secret) return;

  if (!token) {
    throw new Error("Confirme que não é um robô antes de enviar.");
  }

  const body = new URLSearchParams({ secret, response: token });

  try {
    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      { method: "POST", body },
    );
    const result = (await response.json()) as { success?: boolean };
    if (!result.success) {
      throw new Error("Não foi possível confirmar a verificação. Tente novamente.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("verificação")) throw error;
    throw new Error("Não foi possível confirmar a verificação. Tente novamente.");
  }
}
