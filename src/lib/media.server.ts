import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { DRAFT_PATH, MEDIA_BUCKET, maxBytesFor, mediaTypeFor } from "@/lib/media";

/** Validade das ligações enviadas às entidades. */
export const MEDIA_LINK_DAYS = 60;

/**
 * Passa os ficheiros do rascunho para a ocorrência. O formato e o tamanho são
 * confirmados no ficheiro guardado, não no que o navegador declarou.
 */
export async function attachDraftMedia(
  occurrenceId: string,
  draftId: string,
  files: { path: string }[],
): Promise<string[]> {
  const bucket = supabaseAdmin.storage.from(MEDIA_BUCKET);
  const folder = `rascunhos/${draftId}`;
  for (const file of files) {
    if (!DRAFT_PATH.test(file.path) || !file.path.startsWith(`${folder}/`)) {
      throw new Error("Ficheiro inválido.");
    }
  }
  if (files.length === 0) return [];

  const { data: objects } = await bucket.list(folder);
  const stored: string[] = [];
  for (const file of files) {
    const name = file.path.slice(folder.length + 1);
    const metadata = objects?.find((object) => object.name === name)?.metadata as
      { size?: number; mimetype?: string } | null | undefined;
    const type = mediaTypeFor(metadata?.mimetype ?? "");
    if (!type || (metadata?.size ?? Infinity) > maxBytesFor(type)) {
      if (metadata) await bucket.remove([file.path]);
      continue;
    }
    const target = `ocorrencias/${occurrenceId}/${name}`;
    const { error: moveError } = await bucket.move(file.path, target);
    if (moveError) {
      console.error("Mover ficheiro:", moveError.message);
      continue;
    }
    const { error } = await supabaseAdmin
      .from("media")
      .insert({ occurrence_id: occurrenceId, storage_path: target, type });
    if (error) console.error("Registar ficheiro:", error.message);
    else stored.push(target);
  }
  return stored;
}

export async function signMediaLinks(paths: string[]): Promise<string[]> {
  const links: string[] = [];
  for (const path of paths) {
    const { data } = await supabaseAdmin.storage
      .from(MEDIA_BUCKET)
      .createSignedUrl(path, 60 * 60 * 24 * MEDIA_LINK_DAYS);
    if (data?.signedUrl) links.push(data.signedUrl);
  }
  return links;
}

/** Apaga rascunhos com mais de 24 horas. Poucos de cada vez, para não atrasar ninguém. */
export async function cleanOldDrafts() {
  const bucket = supabaseAdmin.storage.from(MEDIA_BUCKET);
  const { data: folders } = await bucket.list("rascunhos", { limit: 5 });
  const limit = Date.now() - 24 * 60 * 60 * 1000;
  for (const folder of folders ?? []) {
    const { data: objects } = await bucket.list(`rascunhos/${folder.name}`);
    const old = (objects ?? []).filter(
      (object) => object.created_at && Date.parse(object.created_at) < limit,
    );
    if (old.length > 0) {
      await bucket.remove(old.map((object) => `rascunhos/${folder.name}/${object.name}`));
    }
  }
}
