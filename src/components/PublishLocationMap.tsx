import L from "leaflet";
import { useEffect, useRef } from "react";

import "leaflet/dist/leaflet.css";
export { PUBLISH_MAP_DEFAULT } from "../lib/mapConstants";
import { MapSearchBar } from "./MapSearchBar";

export function PublishLocationMap({
  latitude,
  longitude,
  onChange,
  recenterKey = 0,
}: {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
  recenterKey?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const coordsRef = useRef({ latitude, longitude });

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  coordsRef.current = { latitude, longitude };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      scrollWheelZoom: true,
      dragging: true,
      touchZoom: true,
      doubleClickZoom: true,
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

    const resize = () => map.invalidateSize();
    const t1 = window.setTimeout(resize, 50);
    const t2 = window.setTimeout(resize, 350);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const pin = markerRef.current;
    if (!pin) return;
    const pos = pin.getLatLng();
    if (Math.abs(pos.lat - latitude) < 1e-7 && Math.abs(pos.lng - longitude) < 1e-7) return;
    pin.setLatLng([latitude, longitude]);
  }, [latitude, longitude]);

  useEffect(() => {
    if (recenterKey < 1) return;
    const map = mapRef.current;
    if (!map) return;
    const { latitude: la, longitude: lo } = coordsRef.current;
    map.flyTo([la, lo], Math.max(map.getZoom(), 15), { animate: true });
  }, [recenterKey]);

  return (
    <div className="events-map publish-location-map">
      <MapSearchBar
        onLocated={(lat, lng) => {
          markerRef.current?.setLatLng([lat, lng]);
          mapRef.current?.flyTo([lat, lng], 16, { animate: true });
          onChangeRef.current(lat, lng);
        }}
      />
      <div
        ref={containerRef}
        className="events-map-canvas publish-location-map-canvas"
        role="application"
        aria-label="Confirmar localização do evento no mapa"
      />
      <p className="publish-map-hint">
        Arraste o mapa, toque para posicionar o pin ou use a busca acima.
      </p>
    </div>
  );
}