import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { TILE_ATTRIBUTION, TILE_URL } from "@/components/vi/map-tiles";

export type LatLng = { latitude: number; longitude: number };

const CASTELO_DE_VIDE: LatLng = { latitude: 39.4157, longitude: -7.4562 };

const markerIcon = L.divIcon({
  className: "",
  html: `<span style="display:block;width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--color-accent,#c2410c);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></span>`,
  iconSize: [22, 22],
  iconAnchor: [11, 22],
});

/**
 * Mapa OpenStreetMap para confirmar ou ajustar a localização.
 * Só corre no browser (carregado através de ClientOnly).
 */
export default function LocationMap({
  value,
  onChange,
  interactive = true,
}: {
  value: LatLng | null;
  onChange?: (value: LatLng) => void;
  interactive?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const start = value ?? CASTELO_DE_VIDE;
    const map = L.map(containerRef.current, {
      center: [start.latitude, start.longitude],
      zoom: value ? 17 : 14,
      zoomControl: false,
      dragging: interactive,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: TILE_ATTRIBUTION,
    }).addTo(map);

    if (interactive) {
      map.on("click", (event: L.LeafletMouseEvent) => {
        onChangeRef.current?.({
          latitude: event.latlng.lat,
          longitude: event.latlng.lng,
        });
      });
    }

    if (interactive) {
      L.control.zoom({ zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" }).addTo(map);
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!value) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    const position: L.LatLngExpression = [value.latitude, value.longitude];
    if (markerRef.current) {
      markerRef.current.setLatLng(position);
    } else {
      const marker = L.marker(position, {
        icon: markerIcon,
        draggable: interactive,
        keyboard: true,
        alt: "Local do problema",
      }).addTo(map);
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onChangeRef.current?.({ latitude: pos.lat, longitude: pos.lng });
      });
      markerRef.current = marker;
    }
    // Sem animação: o passo pode fechar a meio e o mapa já não existir
    map.setView(position, Math.max(map.getZoom(), 16), { animate: false });
  }, [value, interactive]);

  const markCenter = () => {
    const center = mapRef.current?.getCenter();
    if (center) onChangeRef.current?.({ latitude: center.lat, longitude: center.lng });
  };

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        role="application"
        aria-label="Mapa para indicar o local do problema. Toque no mapa para mover o marcador ou use as setas do teclado para deslocar o mapa."
        className="isolate h-72 w-full overflow-hidden rounded-xl border border-border"
      />
      {interactive ? (
        <button
          type="button"
          onClick={markCenter}
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Pôr o marcador no centro do mapa
        </button>
      ) : null}
    </div>
  );
}
