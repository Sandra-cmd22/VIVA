export const HOME_BOOST_PACKAGES = [
  { days: 3, priceCents: 1990, priceLabel: "R$ 19,90" },
  { days: 5, priceCents: 2990, priceLabel: "R$ 29,90" },
  { days: 7, priceCents: 3990, priceLabel: "R$ 39,90" },
] as const;

export function resolveHomeBoostPackage(days: number) {
  return HOME_BOOST_PACKAGES.find((p) => p.days === days);
}

/** Promo de evento no banner — gratuito por enquanto (mesma duração dos pacotes). */
export const EVENT_HOME_BANNER_PACKAGES = HOME_BOOST_PACKAGES.map((p) => ({
  days: p.days,
  priceCents: 0,
  priceLabel: "Gratuito",
}));

export function resolveEventHomeBannerPackage(days: number) {
  return EVENT_HOME_BANNER_PACKAGES.find((p) => p.days === days);
}