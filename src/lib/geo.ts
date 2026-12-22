type Ring = [number, number][];

function pointInRing(lng: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (!a || !b) continue;
    const [xi, yi] = a;
    const [xj, yj] = b;
    const intersects = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Dentro do contorno exterior e fora de todos os buracos. */
function pointInPolygon(lng: number, lat: number, rings: unknown): boolean {
  if (!Array.isArray(rings)) return false;
  const [outer, ...holes] = rings as Ring[];
  if (!Array.isArray(outer) || !pointInRing(lng, lat, outer)) return false;
  return !holes.some((hole) => pointInRing(lng, lat, hole));
}

export function pointInGeometry(lng: number, lat: number, geometry: unknown): boolean {
  const geo = geometry as { type?: string; coordinates?: unknown } | null;
  if (geo?.type === "Polygon") return pointInPolygon(lng, lat, geo.coordinates);
  if (geo?.type === "MultiPolygon" && Array.isArray(geo.coordinates)) {
    return geo.coordinates.some((rings) => pointInPolygon(lng, lat, rings));
  }
  return false;
}
