import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { CATEGORY_LABELS } from "@/lib/occurrences.functions";

const tokenSchema = z.object({
  token: z.string().trim().regex(/^[a-f0-9]{32,128}$/, "Ligação inválida."),
});

const updateSchema = tokenSchema.extend({
  kind: z.enum(["mantem", "resolvido", "informacao"]),
  draftId: z.string().uuid().optional(),
  note: z.string().trim().max(2000).optional(),
  media: z
    .array(
      z.object({
        path: z.string().min(1).max(300),
        type: z.enum(["image", "video"]),
      }),
    )
    .max(5)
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

/**
 * Lê a ocorrência apenas pelo token privado de acompanhamento.
 * Nunca pelo public_id — o public_id não é um mecanismo de autenticação.
 */
export const getOccurrenceByToken = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => tokenSchema.parse(input))
  .handler(async ({ data }): Promise<FollowUpOccurrence> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { MEDIA_BUCKET } = await import("@/lib/media.functions");

    const { data: occurrence } = await supabaseAdmin
      .from("occurrences")
      .select(
        "id, public_id, created_at, category, description, latitude, longitude, parish",
      )
      .eq("follow_up_token", data.token)
      .maybeSingle();

    if (!occurrence) throw new Error(NOT_FOUND);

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

    const authorities = (links ?? []).map((link) => ({
      name:
        (link.authorities as { name: string } | null)?.name ?? "Entidade destinatária",
      sent: Boolean(link.sent_at),
      sentAt: link.sent_at,
    }));

    return {
      publicId: occurrence.public_id,
      createdAt: occurrence.created_at,
      category: occurrence.category,
      categoryLabel: CATEGORY_LABELS[occurrence.category] ?? occurrence.category,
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
  authorities: string[];
};

/**
 * Regista uma declaração do participante e comunica-a às mesmas entidades.
 * A actualização fica guardada na cópia da comunicação já existente em
 * occurrence_authorities — não é criada nenhuma tabela nova.
 */
export const submitOccurrenceUpdate = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => updateSchema.parse(input))
  .handler(async ({ data }): Promise<OccurrenceUpdateResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { MEDIA_BUCKET } = await import("@/lib/media.functions");
    const { sendOccurrenceUpdateEmail } = await import("@/lib/occurrence-email.server");

    const { data: occurrence } = await supabaseAdmin
      .from("occurrences")
      .select(
        "id, public_id, category, parish, participant_name, participant_email",
      )
      .eq("follow_up_token", data.token)
      .maybeSingle();

    if (!occurrence) throw new Error(NOT_FOUND);

    if (data.kind === "informacao" && !data.note && data.media.length === 0) {
      throw new Error("Escreva a informação adicional ou junte uma fotografia.");
    }

    // Novos ficheiros do participante
    const storedPaths: string[] = [];
    if (data.draftId) {
      const prefix = `rascunhos/${data.draftId}/`;
      for (const file of data.media) {
        if (!file.path.startsWith(prefix)) throw new Error("Ficheiro inválido.");
        const fileName = file.path.split("/").pop()!;
        const target = `ocorrencias/${occurrence.id}/${fileName}`;
        const { error: moveError } = await supabaseAdmin.storage
          .from(MEDIA_BUCKET)
          .move(file.path, target);
        const finalPath = moveError ? file.path : target;
        const { error: mediaError } = await supabaseAdmin
          .from("media")
          .insert({ occurrence_id: occurrence.id, storage_path: finalPath, type: file.type });
        if (!mediaError) storedPaths.push(finalPath);
      }
    }

    const mediaLinks: string[] = [];
    for (const path of storedPaths) {
      const { data: signed } = await supabaseAdmin.storage
        .from(MEDIA_BUCKET)
        .createSignedUrl(path, 60 * 60 * 24 * 7);
      if (signed?.signedUrl) mediaLinks.push(signed.signedUrl);
    }

    const { data: links } = await supabaseAdmin
      .from("occurrence_authorities")
      .select("authority_id, message_copy, authorities(name, email)")
      .eq("occurrence_id", occurrence.id);

    let sentCount = 0;
    let total = 0;
    const names: string[] = [];

    for (const link of links ?? []) {
      const authority = link.authorities as { name: string; email: string } | null;
      if (!authority) continue;
      names.push(authority.name);
      total += 1;

      const result = await sendOccurrenceUpdateEmail(authority.email, {
        publicId: occurrence.public_id,
        categoryLabel: CATEGORY_LABELS[occurrence.category] ?? occurrence.category,
        parish: occurrence.parish,
        kind: data.kind,
        note: data.note ?? null,
        mediaLinks,
        participantName: occurrence.participant_name,
        participantEmail: occurrence.participant_email,
      });
      if (result.sent) sentCount += 1;

      const historico = [link.message_copy ?? "", "", "----", result.copy]
        .join("\n")
        .slice(-20000);

      await supabaseAdmin
        .from("occurrence_authorities")
        .update({
          status: result.sent ? "enviado" : "por_enviar",
          sent_at: result.sent ? new Date().toISOString() : null,
          last_error: result.reason ?? null,
          provider_message_id: result.messageId ?? null,
          message_copy: historico,
        })
        .eq("occurrence_id", occurrence.id)
        .eq("authority_id", link.authority_id);
    }

    return { sent: total > 0 && sentCount === total, authorities: names };
  });
