import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { categoryName } from "@/lib/categories";
import { parseInput } from "@/lib/validation";

export type ManagedOccurrence = {
  publicId: string;
  createdAt: string;
  categoryLabel: string;
  description: string;
  parish: string;
  visible: boolean;
};

const NOT_FOUND = "Esta ligação não corresponde a nenhuma participação.";
const codeSchema = z.object({ code: z.string().max(200) });

export const getManagedOccurrence = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseInput(codeSchema, input))
  .handler(async ({ data }): Promise<ManagedOccurrence> => {
    const { readManageCode } = await import("@/lib/manage-link.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const id = await readManageCode(data.code);
    if (!id) throw new Error(NOT_FOUND);

    const { data: row } = await supabaseAdmin
      .from("occurrences")
      .select("public_id, created_at, category, description, parish, public_visible")
      .eq("id", id)
      .maybeSingle();
    if (!row) throw new Error(NOT_FOUND);

    return {
      publicId: row.public_id,
      createdAt: row.created_at,
      categoryLabel: categoryName(row.category),
      description: row.description,
      parish: row.parish,
      visible: row.public_visible,
    };
  });

/** Mostra ou oculta a ocorrência no mapa público. Não apaga nada. */
export const setOccurrenceVisibility = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    parseInput(codeSchema.extend({ visible: z.boolean() }), input),
  )
  .handler(async ({ data }): Promise<{ visible: boolean }> => {
    const { readManageCode } = await import("@/lib/manage-link.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const id = await readManageCode(data.code);
    if (!id) throw new Error(NOT_FOUND);

    const { data: row, error } = await supabaseAdmin
      .from("occurrences")
      .update({ public_visible: data.visible })
      .eq("id", id)
      .select("public_visible")
      .maybeSingle();
    if (error || !row) throw new Error("Não foi possível guardar a alteração. Tente novamente.");
    return { visible: row.public_visible };
  });
