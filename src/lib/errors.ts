/**
 * Mensagem para mostrar à pessoa. Os erros técnicos (respostas em JSON, falhas de
 * rede ou de configuração, em inglês) nunca aparecem no ecrã.
 */
export function userMessage(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message.trim() : "";
  const looksPortuguese =
    /[ãõçáéíóúâêô]/i.test(message) || /^(Escolha|Descreva|Indique|Confirme|Escreva)/.test(message);
  return looksPortuguese && !/^[[{<]/.test(message) ? message : fallback;
}
