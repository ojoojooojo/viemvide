import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  DRAFT_PATH,
  EXTENSIONS,
  MAX_DRAFT_OBJECTS,
  MEDIA_BUCKET,
  maxBytesFor,
  mediaTypeFor,
} from "@/lib/media";
import { parseInput } from "@/lib/validation";

const requestSchema = z.object({
  draftId: z.string().uuid(),
  mimeType: z.string().min(3).max(100),
  size: z.number().int().positive(),
});

/**
 * Valida o ficheiro no servidor e devolve uma autorização temporária de
 * carregamento para o armazenamento privado.
 */
export const createMediaUploadUrl = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseInput(requestSchema, input))
  .handler(async ({ data }) => {
    const type = mediaTypeFor(data.mimeType);
    const extension = EXTENSIONS[data.mimeType];
    if (!type || !extension) {
      throw new Error("Formato de ficheiro não permitido. Use JPG, PNG, WEBP, MP4 ou MOV.");
    }
    if (data.size > maxBytesFor(type)) {
      throw new Error(
        type === "video"
          ? "O vídeo é demasiado grande. O limite é 50 MB."
          : "A fotografia é demasiado grande. O limite é 10 MB.",
      );
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const bucket = supabaseAdmin.storage.from(MEDIA_BUCKET);

    const { data: existing, error: listError } = await bucket.list(`rascunhos/${data.draftId}`);
    if (listError) throw new Error("Não foi possível preparar o carregamento do ficheiro.");
    if ((existing ?? []).length >= MAX_DRAFT_OBJECTS) {
      throw new Error("Já juntou demasiados ficheiros a esta participação.");
    }

    const { data: signed, error } = await bucket.createSignedUploadUrl(
      `rascunhos/${data.draftId}/${crypto.randomUUID()}.${extension}`,
    );
    if (error || !signed) {
      throw new Error("Não foi possível preparar o carregamento do ficheiro.");
    }
    return { path: signed.path, token: signed.token, type };
  });

const removeSchema = z.object({ path: z.string().regex(DRAFT_PATH) });

/** Apaga um ficheiro que o participante retirou antes de enviar. */
export const removeDraftMedia = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseInput(removeSchema, input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.storage.from(MEDIA_BUCKET).remove([data.path]);
    return { ok: true };
  });
