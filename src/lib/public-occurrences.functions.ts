import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type PublicOccurrence = {
  id: string;
  publicId: string;
  createdAt: string;
  category: string;
  description: string;
  latitude: number;
  longitude: number;
  parish: string;
};

/**
 * Ocorrências públicas dos últimos 6 meses.
 * Lê a vista pública, que só contém colunas não pessoais.
 */
export const listPublicOccurrences = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicOccurrence[]> => {
    const supabase = createClient<Database>(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_PUBLISHABLE_KEY"]!,
      { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
    );

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const { data, error } = await supabase
      .from("occurrences_public")
      .select("id, public_id, created_at, category, description, latitude, longitude, parish")
      .gte("created_at", sixMonthsAgo.toISOString())
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) throw new Error("Não foi possível carregar as participações.");

    return (data ?? []).map((row) => ({
      id: row.id!,
      publicId: row.public_id!,
      createdAt: row.created_at!,
      category: row.category!,
      description: row.description!,
      latitude: row.latitude!,
      longitude: row.longitude!,
      parish: row.parish!,
    }));
  },
);
