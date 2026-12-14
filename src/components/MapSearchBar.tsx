import { KeyboardEvent, useState } from "react";
import { Icon } from "../Icon";
import { geocodeSearch } from "../lib/geocode";

export function MapSearchBar({
  onLocated,
  placeholder = "Buscar endereço ou local no mapa…",
  biasCity = "Limoeiro do Norte, CE",
}: {
  onLocated: (lat: number, lng: number, label: string) => void;
  placeholder?: string;
  biasCity?: string;
}) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async () => {
    if (!query.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const hit = await geocodeSearch(query, { biasCity });
      if (!hit) {
        setError("Local não encontrado. Tente outro termo.");
        return;
      }
      onLocated(hit.latitude, hit.longitude, hit.displayName);
      setError(null);
    } catch {
      setError("Falha na busca. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };

  const onSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    e.stopPropagation();
    void runSearch();
  };

  return (
    <div className="map-search-bar" role="search">
      <span className="map-search-bar-icon" aria-hidden>
        <Icon name="search" size={18} />
      </span>
      <input
        type="search"
        enterKeyHint="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onSearchKeyDown}
        placeholder={placeholder}
        aria-label="Buscar localização no mapa"
        disabled={busy}
      />
      <button
        type="button"
        className="map-search-bar-btn"
        disabled={busy}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void runSearch();
        }}
      >
        {busy ? "…" : "Buscar"}
      </button>
      {error && <p className="map-search-bar-error">{error}</p>}
    </div>
  );
}