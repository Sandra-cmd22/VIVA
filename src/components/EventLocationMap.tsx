import L from "leaflet";
import { useEffect, useRef } from "react";

import "leaflet/dist/leaflet.css";
import { PUBLISH_MAP_DEFAULT } from "../lib/mapConstants";

const MAP_TILES =
  "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";

export function EventLocationMap({
  latitude,
  longitude,
}: {
  latitude?: number | null;
  longitude?: number | null;
}) {
  const hasCoords = typeof latitude === "number" && typeof longitude === "number";
  const lat = hasCoords ? latitude : PUBLISH_MAP_DEFAULT.latitude;
  const lng = hasCoords ? longitude : PUBLISH_MAP_DEFAULT.longitude;
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const userMovedRef = useRef(false);
  const initialCoordsKey = useRef(`${lat},${lng}`);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      scrollWheelZoom: true,
      dragging: true,
      touchZoom: true,
      doubleClickZoom: true,
      zoomControl: false,
      attributionControl: true,
    }).setView([lat, lng], hasCoords ? 16 : 13);

    L.control.zoom({ position: "topright" }).addTo(map);

    map.on("dragstart", () => {
      userMovedRef.current = true;
    });
    map.on("zoomstart", () => {
      userMovedRef.current = true;
    });

    L.tileLayer(MAP_TILES, {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">OSM</a> &copy; <a href="https://carto.com/" rel="noreferrer">CARTO</a>',
      subdomains: "abcd",
      maxZoom: 20,
    }).addTo(map);

    const pin = L.marker([lat, lng], {
      icon: L.divIcon({
        className: "detail-map-pin-host",
        html: '<span class="detail-map-pin"></span>',
        iconSize: [32, 32],
        iconAnchor: [16, 32],
      }),
      opacity: hasCoords ? 1 : 0.45,
    }).addTo(map);

    mapRef.current = map;
    markerRef.current = pin;

    const resize = () => map.invalidateSize();
    const t1 = window.setTimeout(resize, 80);
    const t2 = window.setTimeout(resize, 400);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const pin = markerRef.current;
    if (!map || !pin) return;
    pin.setLatLng([lat, lng]);
    pin.setOpacity(hasCoords ? 1 : 0.45);
    const key = `${lat},${lng}`;
    if (userMovedRef.current && key === initialCoordsKey.current) return;
    if (key !== initialCoordsKey.current) {
      initialCoordsKey.current = key;
      userMovedRef.current = false;
    }
    if (!userMovedRef.current) {
      map.setView([lat, lng], hasCoords ? 16 : 13, { animate: true });
    }
  }, [lat, lng, hasCoords]);

  return (
    <div className="detail-location-map-wrap">
      <div
        ref={containerRef}
        className="detail-location-map-canvas"
        role="application"
        aria-label="Mapa da localização do evento"
      />
    </div>
  );
}