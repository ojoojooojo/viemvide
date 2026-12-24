import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { EMAIL_CATEGORY_IDS, externalFor } from "@/lib/categories";
import { COPY, isCopyStatus, isFallback, type Competences } from "@/lib/routing";
import { parseInput } from "@/lib/validation";

/**
 * Gestão da êvi. Tudo o que não seja pedir a ligação ou entrar passa por
 * `managerOnly`: sem sessão válida, nenhuma função chega à base de dados.
 */
const managerOnly = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { hasSession, SESSION_ENDED } = await import("@/lib/gestao-session.server");
  if (!(await hasSession())) throw new Error(SESSION_ENDED);
  return next();
});

const SAVE_FAILED = "Não foi possível guardar a alteração. Tente novamente.";
const LOAD_FAILED = "Não foi possível carregar a informação. Tente novamente.";
const NOT_FOUND = "Esta participação já não existe.";
const ENTITY_NOT_FOUND = "Esta entidade já não existe.";
const LIST_LIMIT = 1000;
const COMPETENCE_IDS = [...EMAIL_CATEGORY_IDS, COPY];

const idSchema = z.object({ id: z.string().uuid() });
const byId = (input: unknown) => parseInput(idSchema, input);

const db = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

/* ---------- Entrada ---------- */

export const requestEntry = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    parseInput(z.object({ turnstileToken: z.string().max(5000).optional() }), input),
  )
  .handler(async ({ data }) => {
    const { verifyTurnstile } = await import("@/lib/turnstile.server");
    const { createEntryToken, managerEmail } = await import("@/lib/gestao-session.server");
    const { sendEntryLink } = await import("@/lib/occurrence-email.server");
    await verifyTurnstile(data.turnstileToken);
    const result = await sendEntryLink(managerEmail(), await createEntryToken());
    if (!result.sent) throw new Error("Não foi possível enviar o email. Tente novamente.");
    return { ok: true };
  });

export const enter = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseInput(z.object({ token: z.string().max(200) }), input))
  .handler(async ({ data }) => {
    const { startSession } = await import("@/lib/gestao-session.server");
    return { active: await startSession(data.token) };
  });

export const leave = createServerFn({ method: "POST" }).handler(async () => {
  const { endSession } = await import("@/lib/gestao-session.server");
  endSession();
  return { active: false };
});

export const getManagerSession = createServerFn({ method: "POST" }).handler(async () => {
  const { hasSession } = await import("@/lib/gestao-session.server");
  return { active: await hasSession() };
});

/* ---------- Participações ---------- */

export type ParticipationRow = {
  id: string;
  publicId: string;
  createdAt: string;
  category: string;
  description: string;
  parish: string;
  visible: boolean;
  sent: boolean;
  /** Entidade que só recebe no seu site: a pessoa foi encaminhada. */
  external: string | null;
};

/** Enviada só quando todas as entidades a receberam. */
/** Entidade para onde a pessoa foi encaminhada, se a êvi não enviou nada. */
const handedOver = (category: string, links: unknown[]) =>
  links.length > 0 ? null : (externalFor(category)?.name ?? null);

const isSent = (links: { sent_at: string | null; status: string }[]) => {
  const main = links.filter((link) => !isCopyStatus(link.status));
  return main.length > 0 && main.every((link) => link.sent_at);
};

export const listParticipations = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .handler(async (): Promise<{ items: ParticipationRow[]; truncated: boolean }> => {
    const client = await db();
    const { data, error } = await client
      .from("occurrences")
      .select(
        "id, public_id, created_at, category, description, parish, public_visible, occurrence_authorities(sent_at, status)",
      )
      .order("created_at", { ascending: false })
      .limit(LIST_LIMIT);
    if (error) throw new Error(LOAD_FAILED);
    return {
      truncated: data.length === LIST_LIMIT,
      items: data.map((row) => ({
        id: row.id,
        publicId: row.public_id,
        createdAt: row.created_at,
        category: row.category,
        description: row.description,
        parish: row.parish,
        visible: row.public_visible,
        sent: isSent(row.occurrence_authorities ?? []),
        external: handedOver(row.category, row.occurrence_authorities ?? []),
      })),
    };
  });

export type ParticipationDetail = ParticipationRow & {
  latitude: number;
  longitude: number;
  participantName: string | null;
  participantEmail: string | null;
  media: { url: string; type: string }[];
  deliveries: {
    name: string;
    sentAt: string | null;
    error: string | null;
    copy: boolean;
    /** Texto do email, tal como seguiu. Vazio depois de apagados os dados pessoais. */
    message: string | null;
  }[];
};

export const getParticipation = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .inputValidator(byId)
  .handler(async ({ data }): Promise<ParticipationDetail> => {
    const client = await db();
    const { MEDIA_BUCKET } = await import("@/lib/media");
    const [occurrence, media, links] = await Promise.all([
      client.from("occurrences").select("*").eq("id", data.id).maybeSingle(),
      client
        .from("media")
        .select("storage_path, type")
        .eq("occurrence_id", data.id)
        .order("created_at", { ascending: true }),
      client
        .from("occurrence_authorities")
        .select("sent_at, status, last_error, message_copy, authorities(name)")
        .eq("occurrence_id", data.id),
    ]);
    if (occurrence.error || media.error || links.error) throw new Error(LOAD_FAILED);
    const row = occurrence.data;
    if (!row) throw new Error(NOT_FOUND);

    const files: ParticipationDetail["media"] = [];
    for (const file of media.data) {
      const { data: signed } = await client.storage
        .from(MEDIA_BUCKET)
        .createSignedUrl(file.storage_path, 60 * 60);
      if (signed?.signedUrl) files.push({ url: signed.signedUrl, type: file.type });
    }
    return {
      id: row.id,
      publicId: row.public_id,
      createdAt: row.created_at,
      category: row.category,
      description: row.description,
      parish: row.parish,
      visible: row.public_visible,
      sent: isSent(links.data),
      external: handedOver(row.category, links.data),
      latitude: row.latitude,
      longitude: row.longitude,
      participantName: row.participant_name,
      participantEmail: row.participant_email,
      media: files,
      deliveries: links.data.map((link) => ({
        name: link.authorities?.name ?? "Entidade eliminada",
        sentAt: link.sent_at,
        error: link.last_error,
        copy: isCopyStatus(link.status),
        message: link.message_copy,
      })),
    };
  });

export const setParticipationVisible = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .inputValidator((input: unknown) => parseInput(idSchema.extend({ visible: z.boolean() }), input))
  .handler(async ({ data }) => {
    const client = await db();
    const { error } = await client
      .from("occurrences")
      .update({ public_visible: data.visible })
      .eq("id", data.id);
    if (error) throw new Error(SAVE_FAILED);
    return { ok: true };
  });

/** Só envia a quem ainda não recebeu. */
export const resendParticipation = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .inputValidator(byId)
  .handler(async ({ data }) => {
    const { deliverOccurrence } = await import("@/lib/occurrence-delivery.server");
    const { emailSent } = await deliverOccurrence(data.id);
    return { sent: emailSent };
  });

/** Apaga o nome, o email e as cópias dos emails enviados, que também os contêm. */
export const erasePersonalData = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .inputValidator(byId)
  .handler(async ({ data }) => {
    const client = await db();
    const copies = await client
      .from("occurrence_authorities")
      .update({ message_copy: null })
      .eq("occurrence_id", data.id);
    const person = await client
      .from("occurrences")
      .update({ participant_name: null, participant_email: null })
      .eq("id", data.id);
    if (copies.error || person.error) throw new Error(SAVE_FAILED);
    return { ok: true };
  });

export const deleteParticipation = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .inputValidator((input: unknown) =>
    parseInput(idSchema.extend({ publicId: z.string().min(1).max(40) }), input),
  )
  .handler(async ({ data }) => {
    const client = await db();
    const { MEDIA_BUCKET } = await import("@/lib/media");
    const { data: row } = await client
      .from("occurrences")
      .select("public_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error(NOT_FOUND);
    if (row.public_id !== data.publicId) {
      throw new Error("O código não corresponde a esta participação.");
    }
    const { data: files } = await client
      .from("media")
      .select("storage_path")
      .eq("occurrence_id", data.id);
    // As entidades e os ficheiros registados são apagados em cascata
    const { error } = await client.from("occurrences").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível apagar a participação. Tente novamente.");
    // Se falhar, a limpeza de ficheiros órfãos trata deles mais tarde
    const paths = (files ?? []).map((file) => file.storage_path);
    if (paths.length > 0) await client.storage.from(MEDIA_BUCKET).remove(paths);
    return { ok: true };
  });

/* ---------- Entidades ---------- */

export type Entity = Competences & {
  email: string;
  /** Recebe no email de quem gere a êvi, e não num email da entidade. */
  diverted: boolean;
  /** Já recebeu participações: ao eliminar, o nome fica no histórico. */
  hasHistory: boolean;
};

async function loadEntities(): Promise<Entity[]> {
  const client = await db();
  const { managerEmail } = await import("@/lib/gestao-session.server");
  const { data, error } = await client
    .from("authorities")
    .select("id, name, email, active, categories, parishes, occurrence_authorities(authority_id)")
    .limit(1, { referencedTable: "occurrence_authorities" })
    // Uma entidade eliminada com histórico fica sem email
    .neq("email", "")
    .order("name", { ascending: true });
  if (error) throw new Error(LOAD_FAILED);
  const own = managerEmail().toLowerCase();
  return data.map(({ occurrence_authorities: links, ...row }) => ({
    ...row,
    diverted: row.email.toLowerCase() === own,
    hasHistory: links.length > 0,
  }));
}

/** Tem de haver sempre quem receba o que mais ninguém trata. */
function assertFallback(entities: Competences[]) {
  if (!entities.some(isFallback)) {
    throw new Error(
      "Tem de haver sempre uma entidade activa a receber «Outro» em todo o concelho. Sem ela, uma participação podia não chegar a ninguém.",
    );
  }
}

export const listEntities = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .handler(async (): Promise<{ entities: Entity[]; parishes: string[]; ownEmail: string }> => {
    const client = await db();
    const { managerEmail } = await import("@/lib/gestao-session.server");
    const [entities, parishes] = await Promise.all([
      loadEntities(),
      client.from("parishes").select("name").eq("in_scope", true).order("name"),
    ]);
    if (parishes.error) throw new Error(LOAD_FAILED);
    return {
      entities,
      parishes: parishes.data.map((row) => row.name),
      ownEmail: managerEmail(),
    };
  });

const entitySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(200),
  categories: z.array(z.string().refine((id) => COMPETENCE_IDS.includes(id))).min(1),
  everywhere: z.boolean(),
  parishes: z.array(z.string().max(160)).max(20),
});

export const saveEntity = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .inputValidator((input: unknown) => parseInput(entitySchema, input))
  .handler(async ({ data }) => {
    const client = await db();
    const { data: known, error: parishError } = await client
      .from("parishes")
      .select("name")
      .eq("in_scope", true);
    if (parishError) throw new Error(LOAD_FAILED);
    const valid = known.map((row) => row.name).filter((name) => data.parishes.includes(name));
    // Na base de dados, nenhuma freguesia quer dizer todo o concelho: nunca por engano
    if (!data.everywhere && valid.length === 0) {
      throw new Error("Escolha pelo menos uma freguesia, ou todo o concelho.");
    }
    const values = {
      name: data.name,
      email: data.email,
      categories: COMPETENCE_IDS.filter((id) => data.categories.includes(id)),
      parishes: data.everywhere ? [] : valid,
    };

    if (!data.id) {
      const { error } = await client.from("authorities").insert({ ...values, active: false });
      if (error) throw new Error(SAVE_FAILED);
      return { ok: true };
    }
    const entities = await loadEntities();
    if (!entities.some((entity) => entity.id === data.id)) throw new Error(ENTITY_NOT_FOUND);
    assertFallback(
      entities.map((entity) => (entity.id === data.id ? { ...entity, ...values } : entity)),
    );
    const { error } = await client.from("authorities").update(values).eq("id", data.id);
    if (error) throw new Error(SAVE_FAILED);
    return { ok: true };
  });

export const setEntityActive = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .inputValidator((input: unknown) => parseInput(idSchema.extend({ active: z.boolean() }), input))
  .handler(async ({ data }) => {
    const client = await db();
    const entities = await loadEntities();
    if (!entities.some((entity) => entity.id === data.id)) throw new Error(ENTITY_NOT_FOUND);
    assertFallback(
      entities.map((entity) =>
        entity.id === data.id ? { ...entity, active: data.active } : entity,
      ),
    );
    const { error } = await client
      .from("authorities")
      .update({ active: data.active })
      .eq("id", data.id);
    if (error) throw new Error(SAVE_FAILED);
    return { ok: true };
  });

export const deleteEntity = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .inputValidator(byId)
  .handler(async ({ data }) => {
    const client = await db();
    const entities = await loadEntities();
    const entity = entities.find((candidate) => candidate.id === data.id);
    if (!entity) throw new Error(ENTITY_NOT_FOUND);
    assertFallback(entities.filter((candidate) => candidate.id !== data.id));
    const { error } = entity.hasHistory
      ? await client
          .from("authorities")
          .update({ active: false, email: "", categories: [], parishes: [] })
          .eq("id", data.id)
      : await client.from("authorities").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível eliminar a entidade. Tente novamente.");
    return { ok: true };
  });

export const testEntityEmail = createServerFn({ method: "POST" })
  .middleware([managerOnly])
  .inputValidator(byId)
  .handler(async ({ data }) => {
    const { sendAuthorityTest } = await import("@/lib/occurrence-email.server");
    const entity = (await loadEntities()).find((candidate) => candidate.id === data.id);
    if (!entity) throw new Error(ENTITY_NOT_FOUND);
    const result = await sendAuthorityTest(entity.email, entity.name);
    if (!result.sent) {
      throw new Error("O serviço de email não aceitou o envio. Verifique o endereço.");
    }
    return { ok: true };
  });
