/** Resolve valor gravado em `imagePath` / `avatarPath` / `bannerPath` para URL do client. */
export function resolveStoredMediaUrl(stored: string | null | undefined, fallback: string): string {
  if (!stored) return fallback;
  if (/^https?:\/\//i.test(stored)) return stored;
  return `/uploads/${stored}`;
}