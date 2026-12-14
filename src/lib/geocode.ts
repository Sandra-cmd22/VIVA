export type GeocodeResult = {
  latitude: number;
  longitude: number;
  displayName: string;
};

/** Busca gratuita via OpenStreetMap (Nominatim). */
export async function geocodeSearch(
  query: string,
  options?: { biasCity?: string },
): Promise<GeocodeResult | null> {
  const term = query.trim();
  if (!term) return null;
  const full =
    options?.biasCity && !term.toLowerCase().includes(options.biasCity.toLowerCase())
      ? `${term}, ${options.biasCity}`
      : term;

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");
  url.searchParams.set("q", full);

  const res = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "User-Agent": "VIVA-Eventos-App/1.0",
    },
  });
  if (!res.ok) return null;
  const rows = (await res.json()) as { lat: string; lon: string; display_name?: string }[];
  const hit = rows[0];
  if (!hit) return null;
  const latitude = Number(hit.lat);
  const longitude = Number(hit.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return {
    latitude,
    longitude,
    displayName: hit.display_name ?? term,
  };
}