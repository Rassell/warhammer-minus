export const SITE_NAME = "Warhammer Minus";
export const SITE_URL = "https://rassell.github.io/warhammer-minus";

/** Absolute canonical URL for an app-relative path (without the base). */
export function canonicalUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized === "/" ? "/" : normalized}`;
}

/** Trim and collapse text for meta descriptions. */
export function metaDescription(value: string, fallback: string): string {
  const collapsed = value.replace(/\s+/g, " ").trim();
  if (collapsed === "") {
    return fallback;
  }
  return collapsed.length > 155 ? `${collapsed.slice(0, 152)}…` : collapsed;
}
