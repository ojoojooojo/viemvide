import type { CategoryId } from "@/lib/categories";

/** O que determina a quem segue uma participação. */
export type Competences = {
  id: string;
  name: string;
  active: boolean;
  categories: string[];
  /** Vazio quer dizer todo o concelho. */
  parishes: string[];
};

const FALLBACK: CategoryId = "outro";

/** Recebe o que mais ninguém trata: "Outro", em todo o concelho. */
export function isFallback(entity: Competences) {
  return entity.active && entity.parishes.length === 0 && entity.categories.includes(FALLBACK);
}

/**
 * Entidades que recebem uma participação: todas as que têm essa categoria nessa
 * freguesia. Se não houver nenhuma, segue para quem recebe "Outro" em todo o concelho.
 */
export function chooseRecipients<T extends Competences>(
  all: T[],
  category: string,
  parish: string,
) {
  const matches = all.filter(
    (entity) =>
      entity.active &&
      entity.categories.includes(category) &&
      (entity.parishes.length === 0 || entity.parishes.includes(parish)),
  );
  return matches.length > 0 ? matches : all.filter(isFallback);
}
