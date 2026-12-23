import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { categoryName, externalFor, isCategoryId } from "@/lib/categories";
import { MAX_FILES } from "@/lib/media";
import type { DeliveryResult } from "@/lib/occurrence-delivery.server";
import { parseInput } from "@/lib/validation";

const submitSchema = z.object({
  draftId: z.string().uuid(),
  category: z.string().max(100).refine(isCategoryId),
  description: z.string().trim().min(10).max(2000),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  media: z
    .array(z.object({ path: z.string().min(1).max(300) }))
    .max(MAX_FILES)
    .default([]),
  participantName: z.string().trim().max(120).optional(),
  participantEmail: z.string().trim().email().max(200).optional(),
  turnstileToken: z.string().max(5000).optional(),
});

export type SubmitOccurrenceResult = {
  publicId: string;
  followUpToken: string;
  parish: string;
  authorities: string[];
  /** Recebem cópia, para conhecimento. */
  copies: string[];
  emailSent: boolean;
  /** A ligação de acompanhamento seguiu para o email do participante. */
  linkEmailSent: boolean;
  /** Ficheiros que não foi possível juntar. */
  mediaFailed: number;
};

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Identificador derivado do rascunho: repetir o mesmo envio encontra a mesma
 * ocorrência em vez de criar outra. Não permite descobrir o rascunho.
 */
async function occurrenceIdFor(draftId: string) {
  const data = new TextEncoder().encode(`vi:ocorrencia:${draftId}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data)).slice(0, 16);
  hash[6] = (hash[6]! & 0x0f) | 0x80;
  hash[8] = (hash[8]! & 0x3f) | 0x80;
  const hex = Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/**
 * Cria a ocorrência. Toda a validação é feita no servidor, incluindo a
 * determinação da freguesia. A ocorrência fica criada mesmo que o email falhe.
 */
export const submitOccurrence = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseInput(submitSchema, input))
  .handler(async ({ data }): Promise<SubmitOccurrenceResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveParishFromCoords } = await import("@/lib/parish.server");
    const { attachDraftMedia } = await import("@/lib/media.server");
    const { verifyTurnstile } = await import("@/lib/turnstile.server");
    const { deliverOccurrence, retryPendingDeliveries } =
      await import("@/lib/occurrence-delivery.server");
    const { sendFollowUpLinkEmail, sendManagerNotice } =
      await import("@/lib/occurrence-email.server");
    const { createManageCode } = await import("@/lib/manage-link.server");

    await verifyTurnstile(data.turnstileToken);

    const parishResult = await resolveParishFromCoords(
      supabaseAdmin,
      data.latitude,
      data.longitude,
    );
    if (parishResult.status !== "abrangida") {
      throw new Error(
        parishResult.status === "fora-de-ambito"
          ? `Este ponto fica em ${parishResult.parish}, que não está abrangida pela êvi.`
          : "A êvi destina-se a problemas no concelho de Castelo de Vide.",
      );
    }

    // Nas entidades que só recebem no seu site, a êvi regista no mapa e não envia
    // nada: não guarda dados pessoais nem ficheiros que ninguém iria receber
    const external = externalFor(data.category);
    const participantEmail = external ? undefined : data.participantEmail;
    const files = external ? [] : data.media;

    // Criar a ocorrência antes de qualquer envio
    const id = await occurrenceIdFor(data.draftId);
    const { error: insertError } = await supabaseAdmin.from("occurrences").insert({
      id,
      category: data.category,
      description: data.description,
      latitude: data.latitude,
      longitude: data.longitude,
      parish: parishResult.parish,
      participant_name: participantEmail ? data.participantName || null : null,
      participant_email: participantEmail ?? null,
      follow_up_token: randomToken(),
      public_visible: true,
    });
    const isRepeat = insertError?.code === "23505";
    if (insertError && !isRepeat) {
      console.error("Registar participação:", insertError.message);
      throw new Error("Não foi possível registar a participação. Tente novamente.");
    }

    const { data: occurrence } = await supabaseAdmin
      .from("occurrences")
      .select("public_id, follow_up_token, parish, category, description, participant_email")
      .eq("id", id)
      .maybeSingle();
    if (!occurrence) {
      throw new Error("Não foi possível registar a participação. Tente novamente.");
    }

    // A partir daqui a ocorrência existe: nenhuma falha pode parecer que não existe
    try {
      await attachDraftMedia(id, data.draftId, files);
    } catch (error) {
      console.error(error);
    }
    const { count } = await supabaseAdmin
      .from("media")
      .select("id", { count: "exact", head: true })
      .eq("occurrence_id", id);
    const mediaFailed = Math.max(files.length - (count ?? 0), 0);

    let delivery: DeliveryResult = { authorities: [], copies: [], emailSent: false };
    let linkEmailSent = false;
    try {
      delivery = await deliverOccurrence(id);
      if (occurrence.participant_email) {
        const result = await sendFollowUpLinkEmail(occurrence.participant_email, {
          publicId: occurrence.public_id,
          categoryLabel: categoryName(occurrence.category),
          followUpToken: occurrence.follow_up_token,
        });
        linkEmailSent = result.sent;
      }
      const notice = await sendManagerNotice({
        publicId: occurrence.public_id,
        categoryLabel: categoryName(occurrence.category),
        description: occurrence.description,
        parish: occurrence.parish,
        delivered: delivery.emailSent,
        external: external?.name,
        manageCode: await createManageCode(id),
      });
      if (!notice.sent) console.error("Aviso de gestão:", notice.reason);
      if (delivery.emailSent) await retryPendingDeliveries(id);
    } catch (error) {
      console.error(error);
    }

    return {
      publicId: occurrence.public_id,
      followUpToken: occurrence.follow_up_token,
      parish: occurrence.parish,
      authorities: delivery.authorities,
      copies: delivery.copies,
      emailSent: delivery.emailSent,
      linkEmailSent,
      mediaFailed,
    };
  });
