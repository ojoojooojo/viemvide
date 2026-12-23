import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import type { PublicOccurrence } from "@/lib/public-occurrences.functions";
import { categoryName } from "@/lib/categories";
import { TILE_ATTRIBUTION, TILE_URL } from "@/components/vi/map-tiles";

const CASTELO_DE_VIDE: [number, number] = [39.4157, -7.4562];

const markerIcon = L.divIcon({
  className: "",
  html: `<span style="display:block;width:20px;height:20px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--color-accent,#c2410c);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></span>`,
  iconSize: [20, 20],
  iconAnchor: [10, 20],
});

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) =>
    char === "&"
      ? "&amp;"
      : char === "<"
        ? "&lt;"
        : char === ">"
          ? "&gt;"
          : char === '"'
            ? "&quot;"
            : "&#39;",
  );
}

/** Mapa público das participações. Só corre no browser. */
export default function OccurrencesMap({ items }: { items: PublicOccurrence[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: CASTELO_DE_VIDE,
      zoom: 13,
      scrollWheelZoom: false,
      zoomControl: false,
    });
    L.control.zoom({ zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" }).addTo(map);
    L.tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: TILE_ATTRIBUTION,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const points: L.LatLngExpression[] = [];

    for (const item of items) {
      const date = new Date(item.createdAt).toLocaleDateString("pt-PT", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
      const popup = `
        <div style="min-width:180px;max-width:240px">
          <strong>${escapeHtml(categoryName(item.category))}</strong>
          <div style="opacity:.75;margin:2px 0 6px">${escapeHtml(date)}</div>
          <div>${escapeHtml(item.description)}</div>
          <div style="opacity:.75;margin-top:6px">${escapeHtml(item.publicId)}</div>
        </div>`;
      L.marker([item.latitude, item.longitude], {
        icon: markerIcon,
        alt: `${categoryName(item.category)}, ${item.publicId}`,
      })
        .bindPopup(popup)
        .addTo(layer);
      points.push([item.latitude, item.longitude]);
    }

    if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points).pad(0.2), { animate: false });
    } else if (points.length === 1) {
      map.setView(points[0]!, 16, { animate: false });
    }
  }, [items]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Mapa das participações públicas em Castelo de Vide"
      className="h-[60vh] min-h-72 w-full overflow-hidden rounded-xl border border-border"
    />
  );
}
