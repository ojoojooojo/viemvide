export const MEDIA_BUCKET = "occurrence-media";
export const MAX_FILES = 5;
/** Folga para quem retira e volta a juntar ficheiros. */
export const MAX_DRAFT_OBJECTS = 10;

export type MediaType = "image" | "video";

/** Formatos guardados. As fotografias são convertidas para JPEG no telemóvel. */
export const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

export const ACCEPTED_FILES = "image/*,.heic,.heif,video/mp4,video/quicktime,video/webm";

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
export const DRAFT_PATH = new RegExp(`^rascunhos/${UUID}/${UUID}\\.[a-z0-9]{2,5}$`);

export function mediaTypeFor(mimeType: string): MediaType | null {
  if (!Object.hasOwn(EXTENSIONS, mimeType)) return null;
  return mimeType.startsWith("video/") ? "video" : "image";
}

export function maxBytesFor(type: MediaType) {
  return (type === "video" ? 50 : 10) * 1024 * 1024;
}
