import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { categoryName, externalFor } from "@/lib/categories";
import { signMediaLinks } from "@/lib/media.server";
import { sendOccurrenceEmail } from "@/lib/occurrence-email.server";
import { COPY_STATUS, chooseCopies, chooseRecipients } from "@/lib/routing";

/** Uma ocorrência mais antiga do que isto já não é reenviada sem intervenção. */
const RETRY_DAYS = 30;
const RETRY_BATCH = 3;

export type DeliveryResult = { authorities: string[]; copies: string[]; emailSent: boolean };

/**
 * Envia a ocorrência às entidades que ainda não a receberam. Pode ser chamada
 * mais de uma vez: nunca repete um envio já aceite.
 */
export async function deliverOccurrence(occurrenceId: string): Promise<DeliveryResult> {
  const { data: occurrence, error } = await supabaseAdmin
    .from("occurrences")
    .select(
      "id, public_id, created_at, category, description, latitude, longitude, parish, participant_name, participant_email",
    )
    .eq("id", occurrenceId)
    .single();
  if (error || !occurrence) throw new Error("Participação não encontrada.");
  // Foi a pessoa que seguiu para o site da entidade
  if (externalFor(occurrence.category)) return { authorities: [], copies: [], emailSent: false };

  const [authorities, links, media] = await Promise.all([
    supabaseAdmin
      .from("authorities")
      .select("id, name, email, active, categories, parishes")
      .eq("active", true),
    supabaseAdmin
      .from("occurrence_authorities")
      .select("authority_id, sent_at")
      .eq("occurrence_id", occurrenceId),
    supabaseAdmin
      .from("media")
      .select("storage_path")
      .eq("occurrence_id", occurrenceId)
      .order("created_at", { ascending: true }),
  ]);
  if (authorities.error || links.error) {
    console.error("Entidades:", authorities.error?.message ?? links.error?.message);
    return { authorities: [], copies: [], emailSent: false };
  }

  const recipients = chooseRecipients(
    authorities.data ?? [],
    occurrence.category,
    occurrence.parish,
  );
  const copies = chooseCopies(authorities.data ?? [], occurrence.category, occurrence.parish);
  const targets = [...recipients, ...copies];
  const alreadySent = new Set(
    (links.data ?? []).filter((link) => link.sent_at).map((link) => link.authority_id),
  );
  const pending = targets.filter((authority) => !alreadySent.has(authority.id));
  const mediaLinks =
    pending.length > 0 ? await signMediaLinks((media.data ?? []).map((m) => m.storage_path)) : [];

  let sentCount = recipients.filter((authority) => alreadySent.has(authority.id)).length;
  for (const authority of pending) {
    const isCopy = !recipients.includes(authority);
    const result = await sendOccurrenceEmail(authority.email, {
      publicId: occurrence.public_id,
      createdAt: occurrence.created_at,
      categoryLabel: categoryName(occurrence.category),
      description: occurrence.description,
      latitude: occurrence.latitude,
      longitude: occurrence.longitude,
      parish: occurrence.parish,
      mediaLinks: isCopy ? [] : mediaLinks,
      // Quem recebe só para conhecimento não precisa dos contactos da pessoa
      participantName: isCopy ? null : occurrence.participant_name,
      participantEmail: isCopy ? null : occurrence.participant_email,
      copyOf: isCopy ? recipients.map((recipient) => recipient.name) : undefined,
    });
    if (result.sent && !isCopy) sentCount += 1;

    const outcome = {
      sent_at: result.sent ? new Date().toISOString() : null,
      status: isCopy
        ? result.sent
          ? COPY_STATUS.sent
          : COPY_STATUS.pending
        : result.sent
          ? "enviado"
          : "por_enviar",
      last_error: result.reason ?? null,
      provider_message_id: result.messageId ?? null,
      message_copy: result.copy,
    };
    const key = { occurrence_id: occurrence.id, authority_id: authority.id };
    const { error: insertError } = await supabaseAdmin
      .from("occurrence_authorities")
      .insert({ ...key, ...outcome });
    if (insertError?.code === "23505") {
      // Já havia registo: um envio falhado nunca apaga um envio aceite
      const { error: updateError } = await supabaseAdmin
        .from("occurrence_authorities")
        .update(outcome)
        .match(key)
        .is("sent_at", null);
      if (updateError) console.error("Registar envio:", updateError.message);
    } else if (insertError) {
      console.error("Registar envio:", insertError.message);
    }
  }

  // Envios falhados a quem deixou de ter esta competência já não são precisos
  if (recipients.length > 0) {
    const { error: staleError } = await supabaseAdmin
      .from("occurrence_authorities")
      .delete()
      .eq("occurrence_id", occurrence.id)
      .is("sent_at", null)
      .not("authority_id", "in", `(${targets.map((authority) => authority.id).join(",")})`);
    if (staleError) console.error("Limpar envios antigos:", staleError.message);
  }

  return {
    authorities: recipients.map((authority) => authority.name),
    copies: copies.map((authority) => authority.name),
    // Só "enviada" se TODAS as entidades aceitaram o email no Resend
    emailSent: recipients.length > 0 && sentCount === recipients.length,
  };
}

/**
 * Volta a tentar os envios recentes que falharam. É chamada depois de um envio
 * bem-sucedido, que é o sinal de que o email está a funcionar. As ocorrências
 * ocultadas do mapa (public_visible = false) não são reenviadas.
 */
export async function retryPendingDeliveries(exceptId: string) {
  const since = new Date(Date.now() - RETRY_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabaseAdmin
    .from("occurrence_authorities")
    .select("occurrence_id, occurrences!inner(created_at, public_visible)")
    .is("sent_at", null)
    .neq("occurrence_id", exceptId)
    .eq("occurrences.public_visible", true)
    .gte("occurrences.created_at", since)
    .limit(RETRY_BATCH);
  for (const id of new Set((data ?? []).map((row) => row.occurrence_id))) {
    await deliverOccurrence(id);
  }
}
