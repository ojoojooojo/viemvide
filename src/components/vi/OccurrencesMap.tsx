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

/** Distância, em píxeis, abaixo da qual os pontos se juntam num só marcador. */
const GROUP_DISTANCE = 34;
const MAX_ZOOM = 19;

function groupIcon(count: number) {
  return L.divIcon({
    className: "",
    html: `<span style="display:flex;width:36px;height:36px;align-items:center;justify-content:center;border-radius:50%;background:var(--color-primary,#104674);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);color:#fff;font-weight:700;font-size:14px">${count}</span>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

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

function describe(item: PublicOccurrence) {
  const date = new Date(item.createdAt).toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Lisbon",
  });
  return `
    <div style="min-width:180px;max-width:240px;overflow-wrap:anywhere">
      <strong>${escapeHtml(categoryName(item.category))}</strong>
      <div style="opacity:.75;margin:2px 0 6px">${escapeHtml(date)}</div>
      <div style="white-space:pre-wrap">${escapeHtml(item.description)}</div>
      <div style="opacity:.75;margin-top:6px">${escapeHtml(item.publicId)}</div>
    </div>`;
}

function openPopup(map: L.Map, items: PublicOccurrence[]) {
  const first = items[0];
  if (!first) return;
  L.popup({ maxHeight: 240, offset: [0, -14] })
    .setLatLng([first.latitude, first.longitude])
    .setContent(items.map(describe).join('<hr style="margin:10px 0;opacity:.3">'))
    .openOn(map);
}

/** Junta os pontos que, no zoom actual, ficariam uns em cima dos outros. */
function groupItems(map: L.Map, items: PublicOccurrence[]) {
  const groups: { center: L.Point; items: PublicOccurrence[] }[] = [];
  for (const item of items) {
    const point = map.project([item.latitude, item.longitude], map.getZoom());
    const near = groups.find((group) => group.center.distanceTo(point) < GROUP_DISTANCE);
    if (near) near.items.push(item);
    else groups.push({ center: point, items: [item] });
  }
  return groups.map((group) => group.items);
}

function drawMarkers(map: L.Map, layer: L.LayerGroup, items: PublicOccurrence[]) {
  layer.clearLayers();
  for (const group of groupItems(map, items)) {
    const first = group[0]!;
    if (group.length === 1) {
      L.marker([first.latitude, first.longitude], {
        icon: markerIcon,
        title: `${categoryName(first.category)}, ${first.publicId}`,
      })
        .on("click", () => openPopup(map, group))
        .addTo(layer);
      continue;
    }
    const bounds = L.latLngBounds(group.map((item) => [item.latitude, item.longitude]));
    L.marker(bounds.getCenter(), {
      icon: groupIcon(group.length),
      title: `${group.length} participações neste local`,
    })
      .on("click", () => {
        // Aproximar separa os pontos; se já não der, mostram-se todos juntos
        const zoom = Math.min(map.getBoundsZoom(bounds.pad(0.3)), MAX_ZOOM);
        if (zoom > map.getZoom() && !bounds.getNorthEast().equals(bounds.getSouthWest(), 1e-5)) {
          map.setView(bounds.getCenter(), zoom, { animate: false });
        } else openPopup(map, group);
      })
      .addTo(layer);
  }
}

/** Mapa público das participações. Só corre no browser. */
export default function OccurrencesMap({
  items,
  selected,
}: {
  items: PublicOccurrence[];
  /** Participação escolhida na lista; `times` permite escolher a mesma outra vez. */
  selected?: { item: PublicOccurrence; times: number } | null;
}) {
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
      maxZoom: MAX_ZOOM,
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

    map.closePopup();
    if (items.length > 1) {
      const points = items.map((item): [number, number] => [item.latitude, item.longitude]);
      map.fitBounds(L.latLngBounds(points).pad(0.2), { animate: false, maxZoom: 17 });
    } else if (items[0]) {
      map.setView([items[0].latitude, items[0].longitude], 16, { animate: false });
    }

    const draw = () => drawMarkers(map, layer, items);
    draw();
    map.on("zoomend", draw);
    return () => {
      map.off("zoomend", draw);
    };
  }, [items]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    const { item } = selected;
    map.setView([item.latitude, item.longitude], Math.max(map.getZoom(), 17), { animate: false });
    openPopup(map, [item]);
  }, [selected]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Mapa das participações públicas em Castelo de Vide"
      className="isolate h-[60vh] min-h-72 w-full overflow-hidden rounded-xl border border-border"
    />
  );
}
