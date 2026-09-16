import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const MEDIA_BUCKET = "occurrence-media";

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"];
export const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_FILES = 5;

const requestSchema = z.object({
  draftId: z.string().uuid(),
  fileName: z.string().min(1).max(200),
  mimeType: z.string().min(3).max(100),
  size: z.number().int().positive(),
});

function extensionFor(fileName: string, mimeType: string) {
  const fromName = fileName.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  return mimeType.split("/")[1] ?? "bin";
}

/**
 * Valida o ficheiro no servidor e devolve uma URL temporária de carregamento
 * para o armazenamento privado. Os ficheiros originais nunca ficam públicos.
 */
export const createMediaUploadUrl = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => requestSchema.parse(input))
  .handler(async ({ data }) => {
    const isImage = ALLOWED_IMAGE_TYPES.includes(data.mimeType);
    const isVideo = ALLOWED_VIDEO_TYPES.includes(data.mimeType);

    if (!isImage && !isVideo) {
      throw new Error("Formato de ficheiro não permitido. Use JPG, PNG, WEBP, MP4 ou MOV.");
    }

    const limit = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (data.size > limit) {
      throw new Error(
        isVideo
          ? "O vídeo é demasiado grande. O limite é 50 MB."
          : "A fotografia é demasiado grande. O limite é 10 MB.",
      );
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const path = `rascunhos/${data.draftId}/${crypto.randomUUID()}.${extensionFor(
      data.fileName,
      data.mimeType,
    )}`;

    const { data: signed, error } = await supabaseAdmin.storage
      .from(MEDIA_BUCKET)
      .createSignedUploadUrl(path);

    if (error || !signed) {
      throw new Error("Não foi possível preparar o carregamento do ficheiro.");
    }

    return {
      path: signed.path,
      token: signed.token,
      type: isVideo ? ("video" as const) : ("image" as const),
    };
  });
