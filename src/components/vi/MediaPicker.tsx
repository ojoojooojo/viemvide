import { useRef } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";

import { ActionButton } from "@/components/vi/ActionButton";
import { StatusMessage } from "@/components/vi/StatusMessage";
import type { useMediaUpload } from "@/hooks/use-media-upload";
import { ACCEPTED_FILES, MAX_FILES } from "@/lib/media";

export function MediaPicker({ media }: { media: ReturnType<typeof useMediaUpload> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { files, uploading, error, add, remove } = media;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        multiple
        accept={ACCEPTED_FILES}
        onChange={(event) => {
          const input = event.target;
          void add(input.files).finally(() => {
            input.value = "";
          });
        }}
      />
      <ActionButton
        type="button"
        variant="secondary"
        onClick={() => inputRef.current?.click()}
        disabled={uploading || files.length >= MAX_FILES}
      >
        {uploading ? (
          <>
            <Loader2 aria-hidden="true" className="animate-spin" /> A juntar ficheiro…
          </>
        ) : (
          <>
            <Camera aria-hidden="true" /> Juntar fotografia ou vídeo
          </>
        )}
      </ActionButton>

      {files.length > 0 ? (
        <ul className="space-y-2">
          {files.map((file) => (
            <li
              key={file.path}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
            >
              <span className="truncate text-sm font-medium">{file.name}</span>
              <button
                type="button"
                onClick={() => remove(file.path)}
                aria-label={`Remover ${file.name}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-semibold text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Trash2 aria-hidden="true" className="size-4" /> Remover
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? (
        <StatusMessage tone="erro" title="Ficheiro não aceite">
          {error}
        </StatusMessage>
      ) : null}
    </>
  );
}
