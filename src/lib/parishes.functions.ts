import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";

const coordsSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export type ParishResult =
  | { status: "abrangida"; parish: string }
  | { status: "fora-de-ambito"; parish: string }
  | { status: "fora-do-concelho" };

type Ring = [number, number][];

function pointInRing(lng: number, lat: number, ring: Ring): boolean {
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

function pointInGeometry(lng: number, lat: number, geometry: unknown): boolean {
  const geo = geometry as { type?: string; coordinates?: unknown };
  if (geo?.type === "Polygon") {
    const rings = geo.coordinates as Ring[];
    const outer = rings?.[0];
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

/**
 * Determina a freguesia a partir das coordenadas. A decisão é sempre feita no
 * servidor — o cidadão nunca escolhe a freguesia.
 */
export const resolveParish = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => coordsSchema.parse(input))
  .handler(async ({ data }): Promise<ParishResult> => {
    const url = process.env["SUPABASE_URL"]!;
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const supabase = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });

    const { data: parishes, error } = await supabase
      .from("parishes")
      .select("name, geometry, in_scope");

    if (error) throw new Error(`Não foi possível verificar a localização: ${error.message}`);

    for (const parish of parishes ?? []) {
      if (pointInGeometry(data.longitude, data.latitude, parish.geometry)) {
        return parish.in_scope
          ? { status: "abrangida", parish: parish.name }
          : { status: "fora-de-ambito", parish: parish.name };
      }
    }

    return { status: "fora-do-concelho" };
  });
