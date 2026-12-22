import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { MEDIA_BUCKET } from "@/lib/media";

/** Prazo indicado na política de privacidade (/privacidade). */
const RETENTION_MONTHS = 12;
const BATCH = 5;

/**
 * Apaga nome, email, ficheiros e cópias dos emails das ocorrências com mais de
 * 12 meses. O resto fica em arquivo, sem identificação. É chamada nas visitas ao
 * mapa e nos envios; trata poucas de cada vez para não atrasar ninguém.
 */
export async function removeExpiredPersonalData() {
  const limit = new Date();
  limit.setMonth(limit.getMonth() - RETENTION_MONTHS);
  const before = limit.toISOString();

  const [people, files, copies] = await Promise.all([
    supabaseAdmin
      .from("occurrences")
      .select("id")
      .lt("created_at", before)
      .or("participant_email.not.is.null,participant_name.not.is.null")
      .limit(BATCH),
    supabaseAdmin
      .from("media")
      .select("id, storage_path, occurrences!inner(created_at)")
      .lt("occurrences.created_at", before)
      .limit(BATCH * 5),
    supabaseAdmin
      .from("occurrence_authorities")
      .select("occurrence_id, occurrences!inner(created_at)")
      .lt("occurrences.created_at", before)
      .not("message_copy", "is", null)
      .limit(BATCH),
  ]);

  const media = files.data ?? [];
  if (media.length > 0) {
    // Primeiro os ficheiros: se falhar, o registo fica e tenta-se na vez seguinte
    const { error } = await supabaseAdmin.storage
      .from(MEDIA_BUCKET)
      .remove(media.map((file) => file.storage_path));
    if (error) console.error("Apagar ficheiros antigos:", error.message);
    else {
      await supabaseAdmin
        .from("media")
        .delete()
        .in(
          "id",
          media.map((file) => file.id),
        );
    }
  }

  const copyIds = (copies.data ?? []).map((row) => row.occurrence_id);
  if (copyIds.length > 0) {
    await supabaseAdmin
      .from("occurrence_authorities")
      .update({ message_copy: null })
      .in("occurrence_id", copyIds);
  }

  const ids = (people.data ?? []).map((row) => row.id);
  if (ids.length > 0) {
    await supabaseAdmin
      .from("occurrences")
      .update({ participant_name: null, participant_email: null })
      .in("id", ids);
  }
}
