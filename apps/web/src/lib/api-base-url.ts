const configuredApiUrl = (
  process.env.NEXT_PUBLIC_API_URL ?? "https://orbitcrm-1.onrender.com/api/v1"
).replace(/\/+$/, "");

export const API_BASE_URL = configuredApiUrl;

export function serverApiUrl(path: string, origin?: string): string {
  if (configuredApiUrl.startsWith("http://") || configuredApiUrl.startsWith("https://")) {
    return `${configuredApiUrl}${path}`;
  }

  const siteOrigin = (
    origin ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  return `${siteOrigin}${configuredApiUrl}${path}`;
}
