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

/** Apaga os ficheiros de ocorrências que já não existem na base de dados. */
export async function cleanDeletedOccurrences() {
  const bucket = supabaseAdmin.storage.from(MEDIA_BUCKET);
  const pageSize = 100;
  for (let page = 0; page < 20; page += 1) {
    const { data: folders } = await bucket.list("ocorrencias", {
      limit: pageSize,
      offset: page * pageSize,
    });
    const ids = (folders ?? []).map((folder) => folder.name);
    if (ids.length === 0) return;
    const { data: existing, error } = await supabaseAdmin
      .from("occurrences")
      .select("id")
      .in("id", ids);
    // Sem uma resposta segura da base de dados, não se apaga nada
    if (error || !existing) return;
    const known = new Set(existing.map((row) => row.id));
    const orphans = ids.filter((id) => !known.has(id)).slice(0, 5);
    for (const id of orphans) {
      const { data: objects } = await bucket.list(`ocorrencias/${id}`);
      const paths = (objects ?? []).map((object) => `ocorrencias/${id}/${object.name}`);
      if (paths.length > 0) await bucket.remove(paths);
    }
    // Apagar altera a paginação: o resto fica para a próxima vez
    if (orphans.length > 0 || ids.length < pageSize) return;
  }
}
