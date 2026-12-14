import { apiRequest } from "./client";
import type { HomeBannerBoost, HomeBoostPackage } from "../types/homeBoost";

export async function fetchHomeBoostPackages() {
  return apiRequest<{ packages: HomeBoostPackage[] }>("/home-boosts/packages");
}

export async function fetchActiveHomeBoosts() {
  return apiRequest<{ boosts: HomeBannerBoost[] }>("/home-boosts/active");
}

export async function createHomeBoost(input: { days: number; banner: File }) {
  const body = new FormData();
  body.append("days", String(input.days));
  body.append("banner", input.banner);
  return apiRequest<{ boost: HomeBannerBoost }>("/home-boosts", {
    method: "POST",
    body,
    auth: true,
  });
}

export async function fetchEventBannerPackages() {
  return apiRequest<{ packages: HomeBoostPackage[] }>("/home-boosts/event-packages");
}

export async function fetchMyHomeBannerBoosts() {
  return apiRequest<{ boosts: HomeBannerBoost[] }>("/me/home-banner-boosts", { auth: true });
}