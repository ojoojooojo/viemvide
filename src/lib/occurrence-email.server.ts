import { MEDIA_LINK_DAYS } from "@/lib/media.server";
import { CONTACT_EMAIL } from "@/lib/site";

/**
 * Enquanto o domínio não estiver verificado no Resend, o envio falha com um
 * erro claro e a ocorrência fica guardada para nova tentativa.
 */
const SENDER_DOMAIN = process.env["VI_SENDER_DOMAIN"] ?? "castelodevide.org";
const FROM = `Vi <ocorrencias@${SENDER_DOMAIN}>`;
const SITE_URL = process.env["VI_SITE_URL"] ?? "https://castelodevide.org";

/**
 * As respostas vão para o participante, se ele deu o contacto. Sem contacto, só
 * há endereço de resposta se existir uma caixa real configurada em VI_REPLY_TO.
 */
function replyAddress(participantEmail?: string | null) {
  return participantEmail || process.env["VI_REPLY_TO"] || null;
}

function replyNote(participantEmail?: string | null) {
  if (participantEmail) return "Ao responder a este email, responde directamente ao participante.";
  const address = replyAddress();
  return address
    ? `Para responder, use este email: ${address}`
    : "A participação é anónima: este endereço não recebe respostas.";
}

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
      ? `Fotografias e vídeo (ligações válidas ${MEDIA_LINK_DAYS} dias):\n${data.mediaLinks.join("\n")}`
      : "Sem fotografias ou vídeo.",
    "",
    `Contacto do participante: ${contacto}`,
    "",
    "A ocorrência foi enviada directamente à entidade destinatária.",
    "A Vi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.",
    replyNote(data.participantEmail),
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
    ? `<p><strong>Fotografias e vídeo</strong> (ligações válidas ${MEDIA_LINK_DAYS} dias):<br>${data.mediaLinks
        .map((link, index) => `<a href="${link}">Ficheiro ${index + 1}</a>`)
        .join("<br>")}</p>`
    : "<p>Sem fotografias ou vídeo.</p>"
}
<p><strong>Contacto do participante:</strong> ${escapeHtml(contacto)}</p>
<hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
<p style="font-size:13px;color:#666">A ocorrência foi enviada directamente à entidade destinatária.<br>
${escapeHtml(replyNote(data.participantEmail))}<br>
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
      ? `Novas fotografias e vídeo (ligações válidas ${MEDIA_LINK_DAYS} dias):\n${data.mediaLinks.join("\n")}`
      : "Sem novos ficheiros.",
    "",
    `Contacto do participante: ${contacto}`,
    "",
    "Esta é uma declaração do participante. A Vi não verifica nem confirma o estado da ocorrência.",
    "A Vi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.",
    replyNote(data.participantEmail),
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
    ? `<p><strong>Novas fotografias e vídeo</strong> (ligações válidas ${MEDIA_LINK_DAYS} dias):<br>${data.mediaLinks
        .map((link, index) => `<a href="${link}">Ficheiro ${index + 1}</a>`)
        .join("<br>")}</p>`
    : "<p>Sem novos ficheiros.</p>"
}
<p><strong>Contacto do participante:</strong> ${escapeHtml(contacto)}</p>
<hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
<p style="font-size:13px;color:#666">Esta é uma declaração do participante. A Vi não verifica nem confirma o estado da ocorrência.<br>
${escapeHtml(replyNote(data.participantEmail))}<br>
A Vi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.</p>
</body></html>`;

  return { subject, text, html };
}

export type SendResult = { sent: boolean; reason?: string; messageId?: string; copy: string };

function buildCopy(to: string, subject: string, text: string, when: Date, outcome: string) {
  const dataHora = when.toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" });
  return [
    `De: ${FROM}`,
    `Para: ${to}`,
    `Assunto: ${subject}`,
    `Data e hora: ${dataHora} (${when.toISOString()})`,
    `Resultado: ${outcome}`,
    "",
    text,
  ].join("\n");
}

/** Envio directo pela API do Resend. Só devolve sent=true se o Resend aceitar o email. */
async function sendViaResend(
  to: string,
  subject: string,
  text: string,
  html: string,
  idempotencyKey: string,
  replyTo: string | null,
): Promise<SendResult> {
  const apiKey = process.env["RESEND_API_KEY"];
  const when = new Date();
  if (!apiKey) {
    const reason = "RESEND_API_KEY indisponível";
    return {
      sent: false,
      reason,
      copy: buildCopy(to, subject, text, when, `por enviar — ${reason}`),
    };
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey.slice(0, 256),
      },
      body: JSON.stringify({
        from: FROM,
        to: [to],
        subject,
        text,
        html,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
    });
    const raw = await response.text();
    let body: { id?: string; message?: string; name?: string } = {};
    try {
      body = JSON.parse(raw);
    } catch {
      /* resposta não-JSON */
    }
    if (!response.ok || !body.id) {
      const reason = `Resend [${response.status}]: ${body.message ?? raw.slice(0, 500)}`;
      console.error(reason);
      return {
        sent: false,
        reason,
        copy: buildCopy(to, subject, text, when, `falhou — ${reason}`),
      };
    }
    return {
      sent: true,
      messageId: body.id,
      copy: buildCopy(to, subject, text, when, `aceite pelo Resend (id ${body.id})`),
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Erro desconhecido no envio";
    return { sent: false, reason, copy: buildCopy(to, subject, text, when, `falhou — ${reason}`) };
  }
}

export async function sendOccurrenceUpdateEmail(
  to: string,
  data: OccurrenceUpdateData,
): Promise<SendResult> {
  const { subject, text, html } = buildUpdateMessage(data);
  return sendViaResend(
    to,
    subject,
    text,
    html,
    `${data.publicId}:${data.kind}:${Date.now()}:${to}`,
    replyAddress(data.participantEmail),
  );
}

export async function sendOccurrenceEmail(
  to: string,
  data: OccurrenceEmailData,
): Promise<SendResult> {
  const { subject, text, html } = buildOccurrenceMessage(data);
  return sendViaResend(
    to,
    subject,
    text,
    html,
    `${data.publicId}:${to}`,
    replyAddress(data.participantEmail),
  );
}

/** Envia ao participante a ligação privada, para não a perder ao fechar a página. */
export async function sendFollowUpLinkEmail(
  to: string,
  data: { publicId: string; categoryLabel: string; followUpToken: string },
): Promise<SendResult> {
  const url = `${SITE_URL}/ocorrencia/${data.followUpToken}`;
  const subject = `A sua participação ${data.publicId} — ligação para acompanhar`;
  const text = [
    `A sua participação ${data.publicId} (${data.categoryLabel}) ficou registada na Vi.`,
    "",
    "Use esta ligação para a acompanhar ou juntar informação:",
    url,
    "",
    "A ligação é privada: quem a tiver consegue ver a sua participação. Não a partilhe. Funciona durante 12 meses.",
    "Se não fez esta participação, ignore este email.",
    "",
    "A Vi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.",
  ].join("\n");
  const html = `<!doctype html><html lang="pt-PT"><body style="font-family:system-ui,sans-serif;color:#2b2b2b;line-height:1.5">
<p>A sua participação <strong>${escapeHtml(data.publicId)}</strong> (${escapeHtml(data.categoryLabel)}) ficou registada na Vi.</p>
<p><a href="${escapeHtml(url)}">Acompanhar a participação ou juntar informação</a></p>
<p>A ligação é privada: quem a tiver consegue ver a sua participação. Não a partilhe. Funciona durante 12 meses.<br>
Se não fez esta participação, ignore este email.</p>
<p style="font-size:13px;color:#666">A Vi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.</p>
</body></html>`;
  return sendViaResend(to, subject, text, html, `${data.publicId}:acompanhar`, null);
}

/**
 * Avisa quem gere a Vi de cada ocorrência nova, com a ligação para a ocultar do
 * mapa. Não inclui o nome nem o email do participante.
 */
export async function sendManagerNotice(data: {
  publicId: string;
  categoryLabel: string;
  description: string;
  parish: string;
  delivered: boolean;
  manageCode: string;
}): Promise<SendResult> {
  const to = process.env["VI_ADMIN_EMAIL"] ?? CONTACT_EMAIL;
  const url = `${SITE_URL}/gerir/${data.manageCode}`;
  const state = data.delivered
    ? "Enviada à entidade destinatária."
    : "ATENÇÃO: ainda não foi enviada à entidade. A Vi volta a tentar.";
  const subject = `${data.delivered ? "Nova ocorrência" : "Por enviar"} ${data.publicId} — ${data.categoryLabel} (${data.parish})`;
  const text = [
    state,
    "",
    "Descrição, tal como aparece no mapa público:",
    data.description,
    "",
    "Ver ou ocultar do mapa:",
    url,
    "",
    "Não reencaminhe este email: a ligação permite ocultar a ocorrência.",
  ].join("\n");
  const html = `<!doctype html><html lang="pt-PT"><body style="font-family:system-ui,sans-serif;color:#2b2b2b;line-height:1.5">
<p><strong>${escapeHtml(data.publicId)}</strong> — ${escapeHtml(data.categoryLabel)} (${escapeHtml(data.parish)})<br>${escapeHtml(state)}</p>
<p>Descrição, tal como aparece no mapa público:</p>
<blockquote style="white-space:pre-wrap;border-left:3px solid #ccc;margin:0;padding-left:12px">${escapeHtml(data.description)}</blockquote>
<p><a href="${escapeHtml(url)}">Ver ou ocultar do mapa</a></p>
<p style="font-size:13px;color:#666">Não reencaminhe este email: a ligação permite ocultar a ocorrência.</p>
</body></html>`;
  return sendViaResend(to, subject, text, html, `${data.publicId}:gestao`, null);
}
