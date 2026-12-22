import { EXTENSIONS } from "@/lib/media";

const MAX_SIDE = 2400;

const VIDEO_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

async function toJpeg(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob) throw new Error("canvas");
    return new File([blob], "fotografia.jpg", { type: "image/jpeg" });
  } catch {
    throw new Error(
      "Não foi possível abrir esta fotografia neste aparelho. Experimente outra, em JPG ou PNG.",
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Converte as fotografias para JPEG antes de saírem do aparelho. A conversão
 * retira os metadados (GPS, modelo do telemóvel, data) e reduz o tamanho.
 */
export async function prepareFile(file: File): Promise<File> {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const videoType = file.type.startsWith("video/") ? file.type : VIDEO_TYPES[extension];
  if (!videoType) return toJpeg(file);
  if (!Object.hasOwn(EXTENSIONS, videoType)) {
    throw new Error("Formato de vídeo não permitido. Use MP4 ou MOV.");
  }
  return file.type === videoType ? file : new File([file], file.name, { type: videoType });
}
