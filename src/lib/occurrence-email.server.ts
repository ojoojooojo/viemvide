import { sendLovableEmail } from "@lovable.dev/email-js";

/**
 * Domínio remetente gerido. Enquanto o domínio não estiver verificado, o envio
 * falha com um erro claro e a ocorrência fica guardada para reenvio manual.
 */
const SENDER_DOMAIN = process.env["VI_SENDER_DOMAIN"] ?? "castelodevide.org";
const FROM = `Vi <ocorrencias@${SENDER_DOMAIN}>`;

export type OccurrenceEmailData = {
  publicId: string;
  createdAt: string;
  categoryLabel: string;
  description: string;
  latitude: number;
  longitude: number;
  parish: string;
  mediaLinks: string[];
  participantName?: string | null | undefined;
  participantEmail?: string | null | undefined;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildOccurrenceMessage(data: OccurrenceEmailData) {
  const mapsUrl = `https://www.openstreetmap.org/?mlat=${data.latitude}&mlon=${data.longitude}#map=18/${data.latitude}/${data.longitude}`;
  const dataHora = new Date(data.createdAt).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
  });

  const contacto =
    data.participantEmail && data.participantName
      ? `${data.participantName} (${data.participantEmail})`
      : data.participantEmail
        ? data.participantEmail
        : "O participante não se identificou.";

  const subject = `Ocorrência ${data.publicId} — ${data.categoryLabel} (${data.parish})`;

  const linhas = [
    `Identificador: ${data.publicId}`,
    `Data e hora: ${dataHora}`,
    `Categoria: ${data.categoryLabel}`,
    `Freguesia: ${data.parish}`,
    `Localização: ${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`,
    `Mapa: ${mapsUrl}`,
    "",
    "Descrição do participante:",
    data.description,
    "",
    data.mediaLinks.length > 0
      ? `Fotografias e vídeo (ligações temporárias, válidas 7 dias):\n${data.mediaLinks.join("\n")}`
      : "Sem fotografias ou vídeo.",
    "",
    `Contacto do participante: ${contacto}`,
    "",
    "A ocorrência foi enviada directamente à entidade destinatária.",
    "A Vi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.",
    "Para responder, use este email: ocorrencias@" + SENDER_DOMAIN,
  ];

  const text = linhas.join("\n");

  const html = `<!doctype html><html lang="pt-PT"><body style="font-family:system-ui,sans-serif;color:#2b2b2b;line-height:1.5">
<h2 style="margin:0 0 16px">Ocorrência ${escapeHtml(data.publicId)}</h2>
<p><strong>Data e hora:</strong> ${escapeHtml(dataHora)}<br>
<strong>Categoria:</strong> ${escapeHtml(data.categoryLabel)}<br>
<strong>Freguesia:</strong> ${escapeHtml(data.parish)}<br>
<strong>Localização:</strong> ${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)} — <a href="${mapsUrl}">ver no mapa</a></p>
<p><strong>Descrição do participante:</strong><br>${escapeHtml(data.description).replace(/\n/g, "<br>")}</p>
${
  data.mediaLinks.length > 0
    ? `<p><strong>Fotografias e vídeo</strong> (ligações temporárias, válidas 7 dias):<br>${data.mediaLinks
        .map((link, index) => `<a href="${link}">Ficheiro ${index + 1}</a>`)
        .join("<br>")}</p>`
    : "<p>Sem fotografias ou vídeo.</p>"
}
<p><strong>Contacto do participante:</strong> ${escapeHtml(contacto)}</p>
<hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
<p style="font-size:13px;color:#666">A ocorrência foi enviada directamente à entidade destinatária.<br>
A Vi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.</p>
</body></html>`;

  return { subject, text, html };
}

export type OccurrenceUpdateKind = "mantem" | "resolvido" | "informacao";

export type OccurrenceUpdateData = {
  publicId: string;
  categoryLabel: string;
  parish: string;
  kind: OccurrenceUpdateKind;
  note?: string | null | undefined;
  mediaLinks: string[];
  participantName?: string | null | undefined;
  participantEmail?: string | null | undefined;
};

const UPDATE_STATEMENTS: Record<OccurrenceUpdateKind, string> = {
  mantem: "O participante indica que a situação se mantém.",
  resolvido: "O participante considera a situação resolvida.",
  informacao: "O participante juntou informação adicional a esta ocorrência.",
};

export function buildUpdateMessage(data: OccurrenceUpdateData) {
  const agora = new Date().toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" });
  const declaracao = UPDATE_STATEMENTS[data.kind];
  const subject = `Actualização do participante — Ocorrência ${data.publicId}`;

  const contacto =
    data.participantEmail && data.participantName
      ? `${data.participantName} (${data.participantEmail})`
      : data.participantEmail
        ? data.participantEmail
        : "O participante não se identificou.";

  const linhas = [
    `Actualização do participante à ocorrência ${data.publicId}.`,
    "",
    declaracao,
    "",
    `Data e hora da actualização: ${agora}`,
    `Categoria: ${data.categoryLabel}`,
    `Freguesia: ${data.parish}`,
    "",
    data.note ? `Informação adicional do participante:\n${data.note}` : "Sem texto adicional.",
    "",
    data.mediaLinks.length > 0
      ? `Novas fotografias e vídeo (ligações temporárias, válidas 7 dias):\n${data.mediaLinks.join("\n")}`
      : "Sem novos ficheiros.",
    "",
    `Contacto do participante: ${contacto}`,
    "",
    "Esta é uma declaração do participante. A Vi não verifica nem confirma o estado da ocorrência.",
    "A Vi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.",
    "Para responder, use este email: ocorrencias@" + SENDER_DOMAIN,
  ];

  const text = linhas.join("\n");

  const html = `<!doctype html><html lang="pt-PT"><body style="font-family:system-ui,sans-serif;color:#2b2b2b;line-height:1.5">
<h2 style="margin:0 0 16px">Actualização do participante — Ocorrência ${escapeHtml(data.publicId)}</h2>
<p style="font-size:16px"><strong>${escapeHtml(declaracao)}</strong></p>
<p><strong>Data e hora da actualização:</strong> ${escapeHtml(agora)}<br>
<strong>Categoria:</strong> ${escapeHtml(data.categoryLabel)}<br>
<strong>Freguesia:</strong> ${escapeHtml(data.parish)}</p>
${
  data.note
    ? `<p><strong>Informação adicional do participante:</strong><br>${escapeHtml(data.note).replace(/\n/g, "<br>")}</p>`
    : "<p>Sem texto adicional.</p>"
}
${
  data.mediaLinks.length > 0
    ? `<p><strong>Novas fotografias e vídeo</strong> (ligações temporárias, válidas 7 dias):<br>${data.mediaLinks
        .map((link, index) => `<a href="${link}">Ficheiro ${index + 1}</a>`)
        .join("<br>")}</p>`
    : "<p>Sem novos ficheiros.</p>"
}
<p><strong>Contacto do participante:</strong> ${escapeHtml(contacto)}</p>
<hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
<p style="font-size:13px;color:#666">Esta é uma declaração do participante. A Vi não verifica nem confirma o estado da ocorrência.<br>
A Vi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.</p>
</body></html>`;

  return { subject, text, html };
}

export async function sendOccurrenceUpdateEmail(
  to: string,
  data: OccurrenceUpdateData,
): Promise<{ sent: boolean; reason?: string; copy: string }> {
  const { subject, text, html } = buildUpdateMessage(data);
  const copy = `Assunto: ${subject}\n\n${text}`;
  const apiKey = process.env["LOVABLE_API_KEY"];

  if (!apiKey) {
    return { sent: false, reason: "LOVABLE_API_KEY indisponível", copy };
  }

  try {
    await sendLovableEmail(
      {
        to,
        from: FROM,
        sender_domain: SENDER_DOMAIN,
        subject,
        html,
        text,
        purpose: "occurrence_update",
        reply_to: `ocorrencias@${SENDER_DOMAIN}`,
        idempotency_key: `${data.publicId}:${data.kind}:${Date.now()}:${to}`,
      },
      { apiKey },
    );
    return { sent: true, copy };
  } catch (error) {
    return {
      sent: false,
      reason: error instanceof Error ? error.message : "Erro desconhecido no envio",
      copy,
    };
  }
}

export async function sendOccurrenceEmail(
  to: string,
  data: OccurrenceEmailData,
): Promise<{ sent: boolean; reason?: string; copy: string }> {
  const { subject, text, html } = buildOccurrenceMessage(data);
  const copy = `Assunto: ${subject}\n\n${text}`;
  const apiKey = process.env["LOVABLE_API_KEY"];

  if (!apiKey) {
    return { sent: false, reason: "LOVABLE_API_KEY indisponível", copy };
  }

  try {
    await sendLovableEmail(
      {
        to,
        from: FROM,
        sender_domain: SENDER_DOMAIN,
        subject,
        html,
        text,
        purpose: "occurrence_notification",
        reply_to: `ocorrencias@${SENDER_DOMAIN}`,
        idempotency_key: `${data.publicId}:${to}`,
      },
      { apiKey },
    );
    return { sent: true, copy };
  } catch (error) {
    return {
      sent: false,
      reason: error instanceof Error ? error.message : "Erro desconhecido no envio",
      copy,
    };
  }
}
