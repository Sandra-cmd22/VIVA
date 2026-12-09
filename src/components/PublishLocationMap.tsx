import L from "leaflet";
import { useEffect, useRef } from "react";

import "leaflet/dist/leaflet.css";

const CITY_CENTER: L.LatLngExpression = [-5.1478, -38.0976];

export function PublishLocationMap({
  latitude,
  longitude,
  onChange,
}: {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      scrollWheelZoom: true,
      zoomControl: true,
    }).setView([latitude, longitude], 15);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const pin = L.marker([latitude, longitude], {
      draggable: true,
      icon: L.divIcon({
        className: "publish-map-pin-host",
        html: '<span class="publish-map-pin"></span>',
        iconSize: [28, 28],
        iconAnchor: [14, 28],
      }),
    }).addTo(map);

    const emit = (lat: number, lng: number) => onChangeRef.current(lat, lng);

    pin.on("dragend", () => {
      const { lat, lng } = pin.getLatLng();
      emit(lat, lng);
    });

    map.on("click", (e) => {
      pin.setLatLng(e.latlng);
      emit(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = pin;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const pin = markerRef.current;
    const map = mapRef.current;
    if (!pin || !map) return;
    const pos = pin.getLatLng();
    if (Math.abs(pos.lat - latitude) < 1e-7 && Math.abs(pos.lng - longitude) < 1e-7) return;
    pin.setLatLng([latitude, longitude]);
    map.setView([latitude, longitude], map.getZoom(), { animate: true });
  }, [latitude, longitude]);

  return (
    <div className="events-map publish-location-map">
      <div
        ref={containerRef}
        className="events-map-canvas publish-location-map-canvas"
        role="application"
        aria-label="Confirmar localização do evento no mapa"
      />
      <p className="publish-map-hint">Toque no mapa ou arraste o pin para confirmar o local.</p>
    </div>
  );
}

export const PUBLISH_MAP_DEFAULT = {
  latitude: CITY_CENTER[0] as number,
  longitude: CITY_CENTER[1] as number,
};