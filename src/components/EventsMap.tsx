import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import type { EventItem } from "../types/event";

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

  const mappable = useMemo(() => events.filter(hasCoords), [events]);

  useEffect(() => {
    onOpenRef.current = onOpen;
  }, [onOpen]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      scrollWheelZoom: true,
      zoomControl: true,
    }).setView(CITY_CENTER, DEFAULT_ZOOM);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);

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
    const bounds = L.latLngBounds([]);

    for (const event of mappable) {
      const latLng: L.LatLngExpression = [event.latitude, event.longitude];
      bounds.extend(latLng);

      const marker = L.circleMarker(latLng, {
        radius: 9,
        color: "#ffffff",
        weight: 2,
        fillColor: "#ff1b62",
        fillOpacity: 0.95,
      });

      marker.bindPopup(
        `<strong>${escapeHtml(event.title)}</strong><br/><span>${escapeHtml(event.place)}</span>`,
      );
      marker.on("click", () => onOpenRef.current(event));
      marker.addTo(layer);
    }

    if (mappable.length === 1) {
      map.setView([mappable[0].latitude, mappable[0].longitude], 15);
    } else if (mappable.length > 1) {
      map.fitBounds(bounds.pad(0.18));
    } else {
      map.setView(CITY_CENTER, DEFAULT_ZOOM);
    }
  }, [mappable]);

  return (
    <div className="events-map">
      <div ref={containerRef} className="events-map-canvas" role="application" aria-label="Mapa de eventos" />
      {mappable.length === 0 && (
        <p className="events-map-empty">
          Nenhum evento com localização no mapa. Os endereços serão exibidos quando as coordenadas forem
          cadastradas.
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