import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { categoryName } from "@/lib/categories";
import { isExpired } from "@/lib/expiry";
import { MAX_FILES } from "@/lib/media";
import { isCopyStatus } from "@/lib/routing";
import { parseInput } from "@/lib/validation";

const tokenSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^[a-f0-9]{32,128}$/, "Ligação inválida."),
});

const updateSchema = tokenSchema.extend({
  kind: z.enum(["mantem", "resolvido", "informacao"]),
  draftId: z.string().uuid().optional(),
  note: z.string().trim().max(2000).optional(),
  media: z
    .array(z.object({ path: z.string().min(1).max(300) }))
    .max(MAX_FILES)
    .default([]),
});

export type FollowUpMedia = { url: string; type: "image" | "video" };

export type FollowUpOccurrence = {
  publicId: string;
  createdAt: string;
  category: string;
  categoryLabel: string;
  description: string;
  latitude: number;
  longitude: number;
  parish: string;
  media: FollowUpMedia[];
  authorities: { name: string; sent: boolean; sentAt: string | null }[];
};

const NOT_FOUND = "Esta ligação não corresponde a nenhuma participação.";
const EXPIRED =
  "Esta ligação já expirou: funciona durante 12 meses após a participação. Se o problema continua, faça uma nova participação.";

/**
 * Lê a ocorrência apenas pelo token privado de acompanhamento.
 * Nunca pelo public_id — o public_id não é um mecanismo de autenticação.
 */
export const getOccurrenceByToken = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseInput(tokenSchema, input))
  .handler(async ({ data }): Promise<FollowUpOccurrence> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { MEDIA_BUCKET } = await import("@/lib/media");

    const { data: occurrence } = await supabaseAdmin
      .from("occurrences")
      .select("id, public_id, created_at, category, description, latitude, longitude, parish")
      .eq("follow_up_token", data.token)
      .maybeSingle();

    if (!occurrence) throw new Error(NOT_FOUND);
    if (isExpired(occurrence.created_at)) throw new Error(EXPIRED);

    const { data: mediaRows } = await supabaseAdmin
      .from("media")
      .select("storage_path, type")
      .eq("occurrence_id", occurrence.id)
      .order("created_at", { ascending: true });

    const media: FollowUpMedia[] = [];
    for (const row of mediaRows ?? []) {
      const { data: signed } = await supabaseAdmin.storage
        .from(MEDIA_BUCKET)
        .createSignedUrl(row.storage_path, 60 * 60);
      if (signed?.signedUrl) {
        media.push({ url: signed.signedUrl, type: row.type === "video" ? "video" : "image" });
      }
    }

    const { data: links } = await supabaseAdmin
      .from("occurrence_authorities")
      .select("status, sent_at, authorities(name)")
      .eq("occurrence_id", occurrence.id);

    const authorities = (links ?? [])
      .filter((link) => !isCopyStatus(link.status))
      .map((link) => ({
        name: (link.authorities as { name: string } | null)?.name ?? "Entidade destinatária",
        sent: Boolean(link.sent_at),
        sentAt: link.sent_at,
      }));

    return {
      publicId: occurrence.public_id,
      createdAt: occurrence.created_at,
      category: occurrence.category,
      categoryLabel: categoryName(occurrence.category),
      description: occurrence.description,
      latitude: occurrence.latitude,
      longitude: occurrence.longitude,
      parish: occurrence.parish,
      media,
      authorities,
    };
  });

export type OccurrenceUpdateResult = {
  sent: boolean;
  mediaFailed: number;
};

const UPDATE_MARK = "==== Actualização do participante ====";
/** Trava simples contra envios repetidos às entidades com a mesma ligação. */
const MAX_UPDATES = 10;

/**
 * Envia às mesmas entidades uma declaração do participante. A cópia junta-se à
 * comunicação já guardada; o resultado do primeiro envio nunca é alterado.
 */
export const submitOccurrenceUpdate = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseInput(updateSchema, input))
  .handler(async ({ data }): Promise<OccurrenceUpdateResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { attachDraftMedia, signMediaLinks } = await import("@/lib/media.server");
    const { deliverOccurrence } = await import("@/lib/occurrence-delivery.server");
    const { sendOccurrenceUpdateEmail } = await import("@/lib/occurrence-email.server");

    const { data: occurrence } = await supabaseAdmin
      .from("occurrences")
      .select("id, public_id, created_at, category, parish, participant_name, participant_email")
      .eq("follow_up_token", data.token)
      .maybeSingle();
    if (!occurrence) throw new Error(NOT_FOUND);
    if (isExpired(occurrence.created_at)) throw new Error(EXPIRED);

    if (data.kind === "informacao" && !data.note && data.media.length === 0) {
      throw new Error("Escreva a informação adicional ou junte uma fotografia.");
    }

    // Se a ocorrência ainda não chegou às entidades, segue primeiro
    const delivery = await deliverOccurrence(occurrence.id);
    if (!delivery.emailSent) {
      throw new Error(
        "A participação ainda não foi enviada à entidade, por isso não é possível juntar informação agora. Tente mais tarde.",
      );
    }

    const { data: allLinks, error: linksError } = await supabaseAdmin
      .from("occurrence_authorities")
      .select("authority_id, status, message_copy, authorities(name, email)")
      .eq("occurrence_id", occurrence.id)
      .not("sent_at", "is", null);
    // Quem recebeu só cópia não recebe as declarações do participante
    const links = (allLinks ?? []).filter((link) => !isCopyStatus(link.status));
    if (linksError || links.length === 0) {
      throw new Error("Não foi possível enviar a actualização. Tente novamente.");
    }
    const previous = Math.max(
      ...links.map((link) => (link.message_copy ?? "").split(UPDATE_MARK).length - 1),
    );
    if (previous >= MAX_UPDATES) {
      throw new Error("Esta participação já atingiu o limite de actualizações.");
    }

    const stored =
      data.draftId && data.media.length > 0
        ? await attachDraftMedia(occurrence.id, data.draftId, data.media)
        : [];
    const mediaLinks = await signMediaLinks(stored);

    let sentCount = 0;
    for (const link of links) {
      const authority = link.authorities as { name: string; email: string } | null;
      if (!authority) continue;
      const result = await sendOccurrenceUpdateEmail(authority.email, {
        publicId: occurrence.public_id,
        categoryLabel: categoryName(occurrence.category),
        parish: occurrence.parish,
        kind: data.kind,
        note: data.note ?? null,
        mediaLinks,
        participantName: occurrence.participant_name,
        participantEmail: occurrence.participant_email,
      });
      if (result.sent) sentCount += 1;

      const { error } = await supabaseAdmin
        .from("occurrence_authorities")
        .update({
          last_error: result.reason ?? null,
          message_copy: [link.message_copy ?? "", UPDATE_MARK, result.copy].join("\n\n"),
        })
        .eq("occurrence_id", occurrence.id)
        .eq("authority_id", link.authority_id);
      if (error) console.error("Registar actualização:", error.message);
    }

    return { sent: sentCount === links.length, mediaFailed: data.media.length - stored.length };
  });
