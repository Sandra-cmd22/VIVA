import { FormEvent, useEffect, useMemo, useState } from "react";
import { EventImage } from "./EventImage";
import { Icon } from "../Icon";
import { promoteEventToHomeBanner } from "../api/events";
import { fetchEventBannerPackages } from "../api/homeBoosts";
import type { EventItem } from "../types/event";
import type { HomeBannerBoost, HomeBoostPackage } from "../types/homeBoost";

export function EventBannerPromoteModal({
  open,
  event,
  onClose,
  onActivated,
}: {
  open: boolean;
  event: EventItem | null;
  onClose: () => void;
  onActivated: (boost: HomeBannerBoost) => void;
}) {
  const [packages, setPackages] = useState<HomeBoostPackage[]>([]);
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void fetchEventBannerPackages()
      .then(({ packages: pkgs }) => {
        setPackages(pkgs);
        if (pkgs[0]) setDays(pkgs[pkgs.length - 1]?.days ?? pkgs[0].days);
      })
      .catch(() => setPackages([]));
    setError(null);
  }, [open]);

  const selected = useMemo(
    () => packages.find((p) => p.days === days) ?? packages[0],
    [packages, days],
  );

  if (!open || !event) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) {
      setError("Escolha por quantos dias o evento ficará no banner.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { boost } = await promoteEventToHomeBanner(event.id, selected.days);
      onActivated(boost);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível ativar o destaque.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="auth-overlay home-boost-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-banner-promote-title"
    >
      <div className="auth-modal home-boost-modal event-banner-promote-modal">
        <button type="button" className="auth-close" aria-label="Fechar" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
        <h2 id="event-banner-promote-title">Destaque no banner da Home</h2>
        <p className="home-boost-lead">
          Seu evento <strong>{event.title}</strong> aparece no carrossel principal da cidade. Por
          enquanto, <strong>gratuito</strong> para testes.
        </p>

        <div className="event-banner-promote-preview">
          <EventImage
            image={event.image}
            imageUrl={event.imageUrl}
            className="event-banner-promote-preview-img"
          />
          <p className="event-banner-promote-preview-copy">
            <span className="eyebrow">{event.category}</span>
            <b>{event.title}</b>
            <small>
              {event.day} · {event.time} · {event.place}
            </small>
          </p>
        </div>

        <form className="home-boost-form" onSubmit={(e) => void submit(e)}>
          <fieldset className="home-boost-packages">
            <legend>Tempo no banner</legend>
            <div className="home-boost-package-grid">
              {packages.map((pkg) => (
                <label
                  key={pkg.days}
                  className={`home-boost-package${days === pkg.days ? " is-selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="event-banner-days"
                    value={pkg.days}
                    checked={days === pkg.days}
                    onChange={() => setDays(pkg.days)}
                  />
                  <span className="home-boost-package-days">{pkg.days} dias</span>
                  <span className="home-boost-package-price">{pkg.priceLabel}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {error && <p className="auth-error home-boost-error">{error}</p>}

          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? "Ativando…" : "Colocar no banner (grátis)"}
          </button>
        </form>
      </div>
    </div>
  );
}