import { MEDIA_LINK_DAYS } from "@/lib/media.server";
import { CONTACT_EMAIL } from "@/lib/site";

/**
 * Enquanto o domínio não estiver verificado no Resend, o envio falha com um
 * erro claro e a ocorrência fica guardada para nova tentativa.
 */
const SENDER_DOMAIN = process.env["VI_SENDER_DOMAIN"] ?? "castelodevide.org";
const FROM = `êvi <ocorrencias@${SENDER_DOMAIN}>`;
const SITE_URL = process.env["VI_SITE_URL"] ?? "https://castelodevide.org";

/**
 * As respostas vão para o participante, se ele deu o contacto. Sem contacto, vão
 * para a caixa da êvi, que é reencaminhada (Cloudflare Email Routing).
 */
function replyAddress(participantEmail?: string | null) {
  return participantEmail || process.env["VI_REPLY_TO"] || `ocorrencias@${SENDER_DOMAIN}`;
}

function replyNote(participantEmail?: string | null) {
  return participantEmail
    ? "Ao responder a este email, responde directamente ao participante."
    : "A participação é anónima: a sua resposta chega a quem gere a êvi, não ao participante.";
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
  /** Só para conhecimento: nomes das entidades que têm de tratar do assunto. */
  copyOf?: string[] | undefined;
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

  const subject = `${data.copyOf ? "Para conhecimento: participação" : "Participação"} ${data.publicId} — ${data.categoryLabel} (${data.parish})`;
  // As fotografias e os contactos só seguem para quem tem de tratar do assunto
  const files = data.copyOf
    ? "As fotografias e o contacto do participante, se existirem, seguem só para a entidade competente."
    : "Sem fotografias ou vídeo.";
  const contact = data.copyOf ? [] : [`Contacto do participante: ${contacto}`, ""];
  const footer = data.copyOf
    ? `Cópia para conhecimento, por ser um problema na sua freguesia. A participação foi enviada a: ${data.copyOf.join(", ")}.`
    : "A participação foi enviada directamente à entidade destinatária.";
  const reply = data.copyOf
    ? "A sua resposta chega a quem gere a êvi."
    : replyNote(data.participantEmail);

  const linhas = [
    `Identificador: ${data.publicId}`,
    `Data e hora: ${dataHora}`,
    `Categoria: ${data.categoryLabel}`,
    `Freguesia: ${data.parish}`,
    "Concelho: Castelo de Vide (distrito de Portalegre)",
    `Localização: ${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`,
    `Mapa: ${mapsUrl}`,
    "",
    "Descrição do participante:",
    data.description,
    "",
    data.mediaLinks.length > 0
      ? `Fotografias e vídeo (ligações válidas ${MEDIA_LINK_DAYS} dias):\n${data.mediaLinks.join("\n")}`
      : files,
    "",
    ...contact,
    footer,
    "A êvi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.",
    reply,
  ];

  const text = linhas.join("\n");

  const html = `<!doctype html><html lang="pt-PT"><body style="font-family:system-ui,sans-serif;color:#2b2b2b;line-height:1.5">
<h2 style="margin:0 0 16px">Participação ${escapeHtml(data.publicId)}</h2>
<p><strong>Data e hora:</strong> ${escapeHtml(dataHora)}<br>
<strong>Categoria:</strong> ${escapeHtml(data.categoryLabel)}<br>
<strong>Freguesia:</strong> ${escapeHtml(data.parish)}<br>
<strong>Concelho:</strong> Castelo de Vide (distrito de Portalegre)<br>
<strong>Localização:</strong> ${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)} — <a href="${mapsUrl}">ver no mapa</a></p>
<p><strong>Descrição do participante:</strong><br>${escapeHtml(data.description).replace(/\n/g, "<br>")}</p>
${
  data.mediaLinks.length > 0
    ? `<p><strong>Fotografias e vídeo</strong> (ligações válidas ${MEDIA_LINK_DAYS} dias):<br>${data.mediaLinks
        .map((link, index) => `<a href="${link}">Ficheiro ${index + 1}</a>`)
        .join("<br>")}</p>`
    : `<p>${escapeHtml(files)}</p>`
}
${data.copyOf ? "" : `<p><strong>Contacto do participante:</strong> ${escapeHtml(contacto)}</p>`}
<hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
<p style="font-size:13px;color:#666">${escapeHtml(footer)}<br>
${escapeHtml(reply)}<br>
A êvi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.</p>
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
  informacao: "O participante juntou informação adicional a esta participação.",
};

export function buildUpdateMessage(data: OccurrenceUpdateData) {
  const agora = new Date().toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" });
  const declaracao = UPDATE_STATEMENTS[data.kind];
  const subject = `Actualização do participante — Participação ${data.publicId}`;

  const contacto =
    data.participantEmail && data.participantName
      ? `${data.participantName} (${data.participantEmail})`
      : data.participantEmail
        ? data.participantEmail
        : "O participante não se identificou.";

  const linhas = [
    `O participante actualizou a participação ${data.publicId}.`,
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
    "Esta é uma declaração do participante. A êvi não verifica nem confirma se o problema se mantém.",
    "A êvi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.",
    replyNote(data.participantEmail),
  ];

  const text = linhas.join("\n");

  const html = `<!doctype html><html lang="pt-PT"><body style="font-family:system-ui,sans-serif;color:#2b2b2b;line-height:1.5">
<h2 style="margin:0 0 16px">Actualização do participante — Participação ${escapeHtml(data.publicId)}</h2>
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
<p style="font-size:13px;color:#666">Esta é uma declaração do participante. A êvi não verifica nem confirma se o problema se mantém.<br>
${escapeHtml(replyNote(data.participantEmail))}<br>
A êvi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.</p>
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
  authority: { id: string; email: string },
  data: OccurrenceEmailData,
): Promise<SendResult> {
  const { subject, text, html } = buildOccurrenceMessage(data);
  return sendViaResend(
    authority.email,
    subject,
    text,
    html,
    // Pela entidade e não só pelo email: duas entidades podem ter o mesmo endereço
    `${data.publicId}:${authority.id}:${authority.email}`,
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
    `A sua participação ${data.publicId} (${data.categoryLabel}) ficou registada na êvi.`,
    "",
    "Use esta ligação para a acompanhar ou juntar informação:",
    url,
    "",
    "A ligação é privada: quem a tiver consegue ver a sua participação. Não a partilhe. Funciona durante 12 meses.",
    "Se não fez esta participação, ignore este email.",
    "",
    "A êvi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.",
  ].join("\n");
  const html = `<!doctype html><html lang="pt-PT"><body style="font-family:system-ui,sans-serif;color:#2b2b2b;line-height:1.5">
<p>A sua participação <strong>${escapeHtml(data.publicId)}</strong> (${escapeHtml(data.categoryLabel)}) ficou registada na êvi.</p>
<p><a href="${escapeHtml(url)}">Acompanhar a participação ou juntar informação</a></p>
<p>A ligação é privada: quem a tiver consegue ver a sua participação. Não a partilhe. Funciona durante 12 meses.<br>
Se não fez esta participação, ignore este email.</p>
<p style="font-size:13px;color:#666">A êvi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.</p>
</body></html>`;
  return sendViaResend(to, subject, text, html, `${data.publicId}:acompanhar`, null);
}

/**
 * Avisa quem gere a êvi de cada ocorrência nova, com a ligação para a ocultar do
 * mapa. Não inclui o nome nem o email do participante.
 */
export async function sendManagerNotice(data: {
  publicId: string;
  categoryLabel: string;
  description: string;
  parish: string;
  delivered: boolean;
  /** Entidade que só recebe no seu site: a pessoa foi encaminhada. */
  external?: string | undefined;
  manageCode: string;
}): Promise<SendResult> {
  const to = process.env["VI_ADMIN_EMAIL"] ?? CONTACT_EMAIL;
  const url = `${SITE_URL}/gerir/${data.manageCode}`;
  const state = data.external
    ? `Registada no mapa. A êvi não enviou nada: a pessoa foi encaminhada para os contactos da entidade (${data.external}).`
    : data.delivered
      ? "Enviada à entidade destinatária."
      : "ATENÇÃO: ainda não foi enviada à entidade. A êvi volta a tentar.";
  const subject = `${data.delivered || data.external ? "Nova participação" : "Por enviar"} ${data.publicId} — ${data.categoryLabel} (${data.parish})`;
  const text = [
    state,
    "",
    "Descrição, tal como aparece no mapa público:",
    data.description,
    "",
    "Ver ou ocultar do mapa:",
    url,
    "",
    "Não reencaminhe este email: a ligação permite ocultar a participação.",
  ].join("\n");
  const html = `<!doctype html><html lang="pt-PT"><body style="font-family:system-ui,sans-serif;color:#2b2b2b;line-height:1.5">
<p><strong>${escapeHtml(data.publicId)}</strong> — ${escapeHtml(data.categoryLabel)} (${escapeHtml(data.parish)})<br>${escapeHtml(state)}</p>
<p>Descrição, tal como aparece no mapa público:</p>
<blockquote style="white-space:pre-wrap;border-left:3px solid #ccc;margin:0;padding-left:12px">${escapeHtml(data.description)}</blockquote>
<p><a href="${escapeHtml(url)}">Ver ou ocultar do mapa</a></p>
<p style="font-size:13px;color:#666">Não reencaminhe este email: a ligação permite ocultar a participação.</p>
</body></html>`;
  return sendViaResend(to, subject, text, html, `${data.publicId}:gestao`, null);
}

/** Ligação de entrada na gestão. Só é enviada para o email de quem gere a êvi. */
export async function sendEntryLink(to: string, token: string): Promise<SendResult> {
  // Depois do "#", a ligação nunca chega aos registos dos servidores
  const url = `${SITE_URL}/gestao#entrar=${token}`;
  const text = [
    "Use esta ligação para entrar na gestão da êvi:",
    url,
    "",
    "Funciona durante 15 minutos. Não a reencaminhe: quem a tiver consegue entrar.",
    "Se não pediu para entrar, ignore este email.",
  ].join("\n");
  const html = `<!doctype html><html lang="pt-PT"><body style="font-family:system-ui,sans-serif;color:#2b2b2b;line-height:1.5">
<p><a href="${escapeHtml(url)}">Entrar na gestão da êvi</a></p>
<p>Funciona durante 15 minutos. Não a reencaminhe: quem a tiver consegue entrar.<br>
Se não pediu para entrar, ignore este email.</p>
</body></html>`;
  return sendViaResend(to, "Entrar na gestão da êvi", text, html, `gestao:${token}`, null);
}

/** Confirma que o endereço de uma entidade recebe os emails da êvi. */
export async function sendAuthorityTest(to: string, name: string): Promise<SendResult> {
  const text = [
    `Este é um email de teste enviado para ${name}.`,
    "",
    "Confirma que este endereço recebe as participações feitas na êvi, sobre problemas no espaço público de Castelo de Vide. Não é preciso fazer nada.",
    "",
    SITE_URL,
    "",
    "A êvi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.",
  ].join("\n");
  const html = `<!doctype html><html lang="pt-PT"><body style="font-family:system-ui,sans-serif;color:#2b2b2b;line-height:1.5">
<p>Este é um email de teste enviado para ${escapeHtml(name)}.</p>
<p>Confirma que este endereço recebe as participações feitas na <a href="${escapeHtml(SITE_URL)}">êvi</a>, sobre problemas no espaço público de Castelo de Vide. Não é preciso fazer nada.</p>
<p style="font-size:13px;color:#666">A êvi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia.</p>
</body></html>`;
  return sendViaResend(
    to,
    "êvi: email de teste",
    text,
    html,
    `teste:${Date.now()}:${to}`,
    replyAddress(null),
  );
}
