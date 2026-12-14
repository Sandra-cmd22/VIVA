import { useCallback, useEffect, useState } from "react";
import { fetchActiveHomeBoosts } from "../api/homeBoosts";
import type { HomeBannerBoost } from "../types/homeBoost";

export function useHomeBoosts() {
  const [boosts, setBoosts] = useState<HomeBannerBoost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { boosts: data } = await fetchActiveHomeBoosts();
      setBoosts(
        data.map((b) => ({
          ...b,
          kind: b.kind ?? (b.eventId ? "event" : "establishment"),
        })),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar destaques");
      setBoosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { boosts, loading, error, reload };
}