import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { pointInGeometry } from "@/lib/geo";
import type { ParishResult } from "@/lib/parishes.functions";

/** Determina a freguesia no servidor a partir das coordenadas. */
export async function resolveParishFromCoords(
  supabase: SupabaseClient<Database>,
  latitude: number,
  longitude: number,
): Promise<ParishResult> {
  const { data, error } = await supabase.from("parishes").select("name, geometry, in_scope");
  if (error) {
    console.error("Freguesias:", error.message);
    throw new Error("Não foi possível verificar a localização. Tente novamente.");
  }

  for (const parish of data ?? []) {
    if (pointInGeometry(longitude, latitude, parish.geometry)) {
      return { status: parish.in_scope ? "abrangida" : "fora-de-ambito", parish: parish.name };
    }
  }
  return { status: "fora-do-concelho" };
}
