import type { z } from "zod";

const FIELD_MESSAGES: Record<string, string> = {
  category: "Escolha uma categoria.",
  description: "Descreva o problema com pelo menos 10 caracteres.",
  latitude: "Indique o local no mapa.",
  longitude: "Indique o local no mapa.",
  participantName: "Verifique o nome indicado.",
  participantEmail: "Indique um email válido.",
  media: "Verifique os ficheiros. Pode juntar até 5.",
  mimeType: "Formato de ficheiro não permitido.",
  fileName: "O nome do ficheiro não é válido.",
  size: "O ficheiro está vazio ou não é válido.",
  name: "Indique o nome da entidade.",
  email: "Indique um email válido.",
  categories: "Escolha pelo menos um problema, ou a cópia para conhecimento.",
  parishes: "Escolha pelo menos uma freguesia, ou todo o concelho.",
  token: "Ligação inválida.",
  note: "A informação adicional é demasiado longa.",
};

/** Valida os dados e, se falharem, devolve uma frase legível em vez do erro técnico. */
export function parseInput<T extends z.ZodTypeAny>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const field = String(result.error.issues[0]?.path[0] ?? "");
  const message = Object.hasOwn(FIELD_MESSAGES, field) ? FIELD_MESSAGES[field] : undefined;
  throw new Error(message ?? "Os dados enviados não são válidos.");
}
