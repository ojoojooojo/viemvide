/** Lista única de categorias: usada no formulário, no mapa, nos emails e na validação. */
export const CATEGORY_LABELS = {
  "higiene-residuos": "Higiene e resíduos",
  "ruas-passeios": "Ruas, passeios e pavimentos",
  iluminacao: "Iluminação",
  "espacos-verdes": "Espaços verdes",
  equipamentos: "Equipamentos públicos",
  "agua-saneamento": "Água e saneamento",
  "estacionamento-sinalizacao": "Estacionamento e sinalização",
  animais: "Animais",
  outro: "Outro",
} as const;

export type CategoryId = keyof typeof CATEGORY_LABELS;

export const CATEGORY_IDS = Object.keys(CATEGORY_LABELS) as [CategoryId, ...CategoryId[]];

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === "string" && Object.hasOwn(CATEGORY_LABELS, value);
}

/** Nunca falha: um valor desconhecido aparece como "Outro". */
export function categoryName(id: string | null | undefined): string {
  return isCategoryId(id) ? CATEGORY_LABELS[id] : CATEGORY_LABELS.outro;
}
