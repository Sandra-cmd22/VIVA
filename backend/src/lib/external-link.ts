export function parseExternalLink(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let href = trimmed;
  if (!/^https?:\/\//i.test(href)) {
    href = `https://${href}`;
  }

  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname) return null;
  return url.href;
}

export function externalLinkFieldError(
  registration: boolean,
  linkRaw: string | null | undefined,
): string | null {
  const parsed = parseExternalLink(linkRaw ?? "");
  if (registration && !parsed) {
    return "Informe o link de inscrição (URL https).";
  }
  if (linkRaw?.trim() && !parsed) {
    return "Link inválido. Use uma URL começando com http:// ou https://.";
  }
  return null;
}