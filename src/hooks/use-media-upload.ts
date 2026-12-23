import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";
import { userMessage } from "@/lib/errors";
import { MAX_FILES, MEDIA_BUCKET, type MediaType } from "@/lib/media";
import { createMediaUploadUrl, removeDraftMedia } from "@/lib/media.functions";
import { prepareFile } from "@/lib/prepare-file";

export type UploadedFile = { path: string; type: MediaType; name: string };

/** Carregamento de fotografias e vídeos, igual no formulário e no acompanhamento. */
export function useMediaUpload(draftId: string) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  const count = useRef(0);
  const requestUpload = useServerFn(createMediaUploadUrl);
  const removeDraft = useServerFn(removeDraftMedia);

  const add = async (selected: FileList | null) => {
    if (!selected || selected.length === 0) return;
    const list = Array.from(selected);
    setError(undefined);
    setUploading(true);
    try {
      for (const original of list) {
        if (count.current >= MAX_FILES) {
          setError(`Pode juntar até ${MAX_FILES} ficheiros. Os restantes não foram juntos.`);
          break;
        }
        const file = await prepareFile(original);
        const signed = await requestUpload({
          data: { draftId, mimeType: file.type, size: file.size },
        });
        const { error: uploadError } = await supabase.storage
          .from(MEDIA_BUCKET)
          .uploadToSignedUrl(signed.path, signed.token, file);
        if (uploadError) throw uploadError;
        count.current += 1;
        setFiles((current) => [
          ...current,
          { path: signed.path, type: signed.type, name: original.name },
        ]);
      }
    } catch (cause) {
      setError(userMessage(cause, "Não foi possível juntar o ficheiro. Tente novamente."));
    } finally {
      setUploading(false);
    }
  };

  const remove = (path: string) => {
    setFiles((current) => current.filter((file) => file.path !== path));
    count.current = Math.max(count.current - 1, 0);
    setError(undefined);
    // Se falhar, a limpeza de rascunhos trata do ficheiro mais tarde
    removeDraft({ data: { path } }).catch(() => undefined);
  };

  /** Repõe ficheiros já carregados, depois de a página recarregar. */
  const restore = (saved: UploadedFile[]) => {
    setFiles(saved);
    count.current = saved.length;
  };

  const reset = () => {
    setFiles([]);
    count.current = 0;
    setError(undefined);
  };

  return { files, uploading, error, add, remove, restore, reset };
}
