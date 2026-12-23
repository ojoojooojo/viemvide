import { createServerFn } from "@tanstack/react-start";

import { COPY } from "@/lib/routing";

export type PublicEntity = { name: string; categories: string[]; copyOnly: boolean };

/** Quem recebe as participações, para a página inicial. Nunca inclui os emails. */
export const listPublicEntities = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicEntity[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("authorities")
      .select("name, categories")
      .eq("active", true)
      .order("name", { ascending: true });
    if (error) throw new Error("Não foi possível carregar as entidades.");
    return data
      .map((row) => ({ ...row, copyOnly: row.categories.every((id) => id === COPY) }))
      .sort((a, b) => b.categories.length - a.categories.length);
  },
);
