import type { SupabaseClient } from "@supabase/supabase-js";

export type ParishLookup =
  | { status: "abrangida"; parish: string }
  | { status: "fora-de-ambito"; parish: string }
  | { status: "fora-do-concelho" };

type Ring = [number, number][];

export function pointInRing(lng: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (!a || !b) continue;
    const [xi, yi] = a;
    const [xj, yj] = b;
    const intersects =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function pointInGeometry(lng: number, lat: number, geometry: unknown): boolean {
  const geo = geometry as { type?: string; coordinates?: unknown };
  if (geo?.type === "Polygon") {
    const outer = (geo.coordinates as Ring[])?.[0];
    return Array.isArray(outer) ? pointInRing(lng, lat, outer) : false;
  }
  if (geo?.type === "MultiPolygon") {
    const polygons = geo.coordinates as Ring[][];
    return (
      Array.isArray(polygons) &&
      polygons.some((rings) => {
        const outer = rings?.[0];
        return Array.isArray(outer) ? pointInRing(lng, lat, outer) : false;
      })
    );
  }
  return false;
}

/** Determina a freguesia no servidor a partir das coordenadas. */
export async function resolveParishFromCoords(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  latitude: number,
  longitude: number,
): Promise<ParishLookup> {
  const { data, error } = await supabase.from("parishes").select("name, geometry, in_scope");
  if (error) throw new Error(`Não foi possível verificar a localização: ${error.message}`);

  for (const parish of data ?? []) {
    if (pointInGeometry(longitude, latitude, parish.geometry)) {
      return parish.in_scope
        ? { status: "abrangida", parish: parish.name }
        : { status: "fora-de-ambito", parish: parish.name };
    }
  }
  return { status: "fora-do-concelho" };
}
