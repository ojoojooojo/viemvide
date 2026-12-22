import { createServerFn } from "@tanstack/react-start";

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
 * Ocorrências públicas. A vista só contém colunas não pessoais e já filtra por
 * visibilidade e pelos últimos 6 meses.
 */
export const listPublicOccurrences = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicOccurrence[]> => {
    const { createPublicClient } = await import("@/lib/public-client.server");
    const { data, error } = await createPublicClient()
      .from("occurrences_public")
      .select("public_id, created_at, category, description, latitude, longitude, parish")
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) throw new Error("Não foi possível carregar as participações.");

    try {
      const { removeExpiredPersonalData } = await import("@/lib/retention.server");
      await removeExpiredPersonalData();
    } catch (cause) {
      // Nunca impede o mapa de abrir
      console.error("Limpeza de dados antigos:", cause);
    }

    return (data ?? []).map((row) => ({
      id: row.public_id!,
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
