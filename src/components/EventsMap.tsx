import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import type { EventItem } from "../types/event";
import { MapSearchBar } from "./MapSearchBar";

import "leaflet/dist/leaflet.css";

const CITY_CENTER: L.LatLngExpression = [-5.1478, -38.0976];
const DEFAULT_ZOOM = 13;

function hasCoords(event: EventItem): event is EventItem & { latitude: number; longitude: number } {
  return typeof event.latitude === "number" && typeof event.longitude === "number";
}

export function EventsMap({
  events,
  onOpen,
}: {
  events: EventItem[];
  onOpen: (event: EventItem) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onOpenRef = useRef(onOpen);
  const userMovedRef = useRef(false);
  const lastFitKeyRef = useRef("");

  const mappable = useMemo(() => events.filter(hasCoords), [events]);
  const fitKey = useMemo(() => mappable.map((e) => e.id).sort().join(","), [mappable]);

  useEffect(() => {
    onOpenRef.current = onOpen;
  }, [onOpen]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      scrollWheelZoom: true,
      dragging: true,
      touchZoom: true,
      doubleClickZoom: true,
      zoomControl: true,
    }).setView(CITY_CENTER, DEFAULT_ZOOM);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    map.on("dragstart", () => {
      userMovedRef.current = true;
    });
    map.on("zoomstart", () => {
      userMovedRef.current = true;
    });

    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);

    const resize = () => map.invalidateSize();
    const t1 = window.setTimeout(resize, 50);
    const t2 = window.setTimeout(resize, 350);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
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
    const bounds = L.latLngBounds([]);

    for (const event of mappable) {
      const latLng: L.LatLngExpression = [event.latitude, event.longitude];
      bounds.extend(latLng);

      const marker = L.circleMarker(latLng, {
        radius: 9,
        color: "#ffffff",
        weight: 2,
        fillColor: "#0f766e",
        fillOpacity: 0.95,
      });

      marker.bindPopup(
        `<strong>${escapeHtml(event.title)}</strong><br/><span>${escapeHtml(event.place)}</span>`,
      );
      marker.on("click", () => onOpenRef.current(event));
      marker.addTo(layer);
    }

    if (fitKey !== lastFitKeyRef.current) {
      lastFitKeyRef.current = fitKey;
      userMovedRef.current = false;
    }

    if (userMovedRef.current) return;

    if (mappable.length === 1) {
      map.setView([mappable[0].latitude, mappable[0].longitude], 15);
    } else if (mappable.length > 1) {
      map.fitBounds(bounds.pad(0.18));
    } else {
      map.setView(CITY_CENTER, DEFAULT_ZOOM);
    }
  }, [mappable, fitKey]);

  return (
    <div className="events-map">
      <MapSearchBar
        onLocated={(lat, lng) => {
          const map = mapRef.current;
          if (!map) return;
          userMovedRef.current = true;
          map.flyTo([lat, lng], 16, { animate: true });
        }}
      />
      <div ref={containerRef} className="events-map-canvas" role="application" aria-label="Mapa de eventos" />
      {mappable.length === 0 && (
        <p className="events-map-empty">
          Nenhum evento com localização no mapa. Use a busca acima ou filtre eventos com endereço
          cadastrado.
        </p>
      )}
    </div>
  );
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}