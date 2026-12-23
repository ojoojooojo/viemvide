import { z } from "zod";

import { isCategoryId } from "@/lib/categories";
import { DRAFT_PATH, MAX_FILES } from "@/lib/media";

/**
 * Rascunho do formulário, guardado só neste separador do navegador, para não se
 * perder se a página recarregar (acontece em telemóveis ao abrir a câmara).
 * O nome e o email nunca são guardados aqui.
 */
const KEY = "vi:rascunho";
const MAX_AGE = 2 * 60 * 60 * 1000;

const draftSchema = z.object({
  savedAt: z.number(),
  draftId: z.string().uuid(),
  reached: z.number().int().min(0).max(5),
  coords: z.object({ latitude: z.number(), longitude: z.number() }),
  parish: z.string().nullable(),
  category: z.string().refine(isCategoryId).nullable(),
  description: z.string().max(2000),
  wantsFollowUp: z.boolean(),
  files: z
    .array(
      z.object({
        path: z.string().regex(DRAFT_PATH),
        type: z.enum(["image", "video"]),
        name: z.string(),
      }),
    )
    .max(MAX_FILES),
});

export type FormDraft = z.infer<typeof draftSchema>;

export function loadDraft(): FormDraft | null {
  try {
    const parsed = draftSchema.safeParse(JSON.parse(sessionStorage.getItem(KEY) ?? "null"));
    if (!parsed.success || Date.now() - parsed.data.savedAt > MAX_AGE) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function saveDraft(draft: Omit<FormDraft, "savedAt">) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
  } catch {
    // Sem armazenamento, o formulário funciona na mesma
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nada a fazer
  }
}
