const INTERNAL_MEDIA_PATH = '/api/media';

function allowedHosts(): Set<string> {
  const raw = [
    process.env.MEDIA_ALLOWED_HOSTS,
    process.env.NEXT_PUBLIC_MEDIA_ALLOWED_HOSTS,
  ]
    .filter(Boolean)
    .join(',');

  const hosts = new Set<string>();
  for (const value of raw.split(',')) {
    const host = value.trim().toLowerCase();
    if (host) hosts.add(host);
  }

  const endpoint = process.env.COZE_BUCKET_ENDPOINT_URL;
  if (endpoint) {
    try {
      hosts.add(new URL(endpoint).hostname.toLowerCase());
    } catch {
      // Ignore malformed endpoint configuration.
    }
  }

  return hosts;
}

/** Public bytes are exposed only through the stable media proxy. */
export function internalMediaUrl(fileKey: string): string {
  return `${INTERNAL_MEDIA_PATH}?key=${encodeURIComponent(fileKey)}`;
}

export function isInternalMediaUrl(value: string): boolean {
  return value.startsWith(`${INTERNAL_MEDIA_PATH}?`);
}

export function isAllowedMediaUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const url = value.trim();
  if (!url) return false;
  if (isInternalMediaUrl(url)) return true;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return allowedHosts().has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}
