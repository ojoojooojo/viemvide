import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const CATEGORY_LABELS: Record<string, string> = {
  "higiene-residuos": "Higiene e resíduos",
  "ruas-passeios": "Ruas, passeios e pavimentos",
  iluminacao: "Iluminação",
  "espacos-verdes": "Espaços verdes",
  equipamentos: "Equipamentos públicos",
  "agua-saneamento": "Água e saneamento",
  "estacionamento-sinalizacao": "Estacionamento e sinalização",
  animais: "Animais",
  outro: "Outro",
};

const submitSchema = z.object({
  draftId: z.string().uuid(),
  category: z.string().refine((value) => value in CATEGORY_LABELS, "Categoria inválida."),
  description: z.string().trim().min(10).max(4000),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  media: z
    .array(
      z.object({
        path: z.string().min(1).max(300),
        type: z.enum(["image", "video"]),
      }),
    )
    .max(5)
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
  emailSent: boolean;
};

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Cria a ocorrência. Toda a validação é feita no servidor, incluindo a
 * determinação da freguesia a partir das coordenadas. A ocorrência fica
 * criada mesmo que o envio do email falhe.
 */
export const submitOccurrence = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => submitSchema.parse(input))
  .handler(async ({ data }): Promise<SubmitOccurrenceResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveParishFromCoords } = await import("@/lib/parish.server");
    const { MEDIA_BUCKET } = await import("@/lib/media.functions");
    const { verifyTurnstile } = await import("@/lib/turnstile.server");

    // 0. Verificação anti-spam (activa quando as chaves estiverem configuradas)
    await verifyTurnstile(data.turnstileToken);

    // 1. Freguesia determinada novamente no servidor
    const parishResult = await resolveParishFromCoords(
      supabaseAdmin,
      data.latitude,
      data.longitude,
    );
    if (parishResult.status !== "abrangida") {
      throw new Error(
        parishResult.status === "fora-de-ambito"
          ? `Este ponto fica em ${parishResult.parish}, que não está abrangida pela Vi.`
          : "A Vi destina-se a ocorrências no concelho de Castelo de Vide.",
      );
    }

    // 2. Ficheiros: só rascunhos desta sessão
    const prefix = `rascunhos/${data.draftId}/`;
    for (const file of data.media) {
      if (!file.path.startsWith(prefix)) {
        throw new Error("Ficheiro inválido.");
      }
    }

    // 3. Criar a ocorrência (antes de qualquer envio)
    const followUpToken = randomToken();
    const wantsFollowUp = Boolean(data.participantEmail);

    const { data: occurrence, error: insertError } = await supabaseAdmin
      .from("occurrences")
      .insert({
        category: data.category,
        description: data.description,
        latitude: data.latitude,
        longitude: data.longitude,
        parish: parishResult.parish,
        participant_name: wantsFollowUp ? (data.participantName ?? null) : null,
        participant_email: wantsFollowUp ? (data.participantEmail ?? null) : null,
        follow_up_token: followUpToken,
        public_visible: true,
      })
      .select("id, public_id, created_at")
      .single();

    if (insertError || !occurrence) {
      throw new Error("Não foi possível registar a ocorrência. Tente novamente.");
    }

    // 4. Mover a multimédia do rascunho para a ocorrência
    const storedPaths: string[] = [];
    for (const file of data.media) {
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

    // 5. Entidades destinatárias (configuração categoria → entidade)
    const { data: authorities } = await supabaseAdmin
      .from("authorities")
      .select("id, name, email, categories, parishes")
      .eq("active", true);

    const all = authorities ?? [];
    let recipients = all.filter(
      (authority) =>
        authority.categories.includes(data.category) &&
        (authority.parishes.length === 0 || authority.parishes.includes(parishResult.parish)),
    );
    if (recipients.length === 0) {
      recipients = all.filter(
        (authority) =>
          authority.parishes.length === 0 && authority.categories.includes("outro"),
      );
    }

    // 6. Ligações temporárias para a multimédia
    const mediaLinks: string[] = [];
    for (const path of storedPaths) {
      const { data: signed } = await supabaseAdmin.storage
        .from(MEDIA_BUCKET)
        .createSignedUrl(path, 60 * 60 * 24 * 7);
      if (signed?.signedUrl) mediaLinks.push(signed.signedUrl);
    }

    // 7. Envio do email — a falha nunca apaga a ocorrência
    const { sendOccurrenceEmail } = await import("@/lib/occurrence-email.server");
    let sentCount = 0;

    for (const authority of recipients) {
      const result = await sendOccurrenceEmail(authority.email, {
        publicId: occurrence.public_id,
        createdAt: occurrence.created_at,
        categoryLabel: CATEGORY_LABELS[data.category] ?? data.category,
        description: data.description,
        latitude: data.latitude,
        longitude: data.longitude,
        parish: parishResult.parish,
        mediaLinks,
        participantName: wantsFollowUp ? data.participantName : null,
        participantEmail: wantsFollowUp ? data.participantEmail : null,
      });
      if (result.sent) sentCount += 1;

      await supabaseAdmin.from("occurrence_authorities").insert({
        occurrence_id: occurrence.id,
        authority_id: authority.id,
        sent_at: result.sent ? new Date().toISOString() : null,
        status: result.sent ? "enviado" : "por_enviar",
        last_error: result.reason ?? null,
        provider_message_id: result.messageId ?? null,
        message_copy: result.copy,
      });
    }

    return {
      publicId: occurrence.public_id,
      followUpToken,
      parish: parishResult.parish,
      authorities: recipients.map((authority) => authority.name),
      // Só "enviada" se TODAS as entidades aceitaram o email no Resend
      emailSent: recipients.length > 0 && sentCount === recipients.length,
    };
  });
