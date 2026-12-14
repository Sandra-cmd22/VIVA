import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchCreators } from "../api/creators";
import { establishmentMatchesQuery } from "../lib/search";
import type { EstablishmentListItem } from "../types/establishment";

export function useEstablishments() {
  const [establishments, setEstablishments] = useState<EstablishmentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { creators } = await fetchCreators();
      setEstablishments(creators);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar estabelecimentos");
      setEstablishments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { establishments, loading, error, reload };
}

export function useEstablishmentSearch(
  query: string,
  catalog: EstablishmentListItem[],
  catalogLoading: boolean,
) {
  const [remote, setRemote] = useState<EstablishmentListItem[]>([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const term = query.trim();

  useEffect(() => {
    if (!term) {
      setRemote([]);
      setRemoteLoading(false);
      return;
    }
    const handle = window.setTimeout(() => {
      setRemoteLoading(true);
      void fetchCreators({ q: term })
        .then(({ creators }) => setRemote(creators))
        .catch(() => setRemote([]))
        .finally(() => setRemoteLoading(false));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [term]);

  const matches = useMemo(() => {
    if (!term) return [];
    const local = catalog.filter((item) => establishmentMatchesQuery(item, term));
    const byId = new Map<string, EstablishmentListItem>();
    for (const item of [...remote, ...local]) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
    return [...byId.values()].sort((a, b) =>
      a.displayName.localeCompare(b.displayName, "pt-BR"),
    );
  }, [catalog, remote, term]);

  const loading =
    Boolean(term) && (remoteLoading || (catalogLoading && catalog.length === 0));

  return { matches, loading };
}