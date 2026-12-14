/** Capas estáticas em /public/event-covers (uma foto por evento, sem sprite). */
export function eventCoverUrl(imageFallback: number, imageUrl?: string | null) {
  if (imageUrl) return imageUrl;
  const index = Math.max(0, Math.min(10, imageFallback));
  return `/event-covers/cover-${String(index).padStart(2, "0")}.jpg`;
}