import { getMediaBucketName, getStorage } from '@/lib/storage';

const MANAGED_FOLDERS = new Set(['articles', 'credentials', 'notes', 'timeline', 'wall']);

function normalizeKey(value: string): string | null {
  let key = value.replace(/^\/+/, '');
  if (!key || key.length > 512 || key.includes('..') || /[\u0000-\u001f\u007f]/.test(key)) {
    return null;
  }

  key = decodeURIComponent(key);
  const bucket = getMediaBucketName();
  if (key.startsWith(`${bucket}/`)) key = key.slice(bucket.length + 1);

  const folder = key.split('/')[0];
  return MANAGED_FOLDERS.has(folder) ? key : null;
}

function storageHosts(): Set<string> {
  const hosts = new Set<string>();
  for (const value of [process.env.COZE_SUPABASE_URL, process.env.COZE_BUCKET_ENDPOINT_URL]) {
    if (!value) continue;
    try {
      hosts.add(new URL(value).hostname.toLowerCase());
    } catch {
      // Ignore malformed optional configuration.
    }
  }
  return hosts;
}

/** Extract a managed object key from stable proxy or signed storage URLs. */
export function extractManagedMediaKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!input) return null;

  try {
    const url = new URL(input, 'http://local.invalid');
    if (url.pathname === '/api/media') {
      return normalizeKey(url.searchParams.get('key') ?? '');
    }

    const hosts = storageHosts();
    if (!hosts.has(url.hostname.toLowerCase())) return null;

    const supabasePrefix = `/storage/v1/object/sign/${getMediaBucketName()}/`;
    if (url.pathname.startsWith(supabasePrefix)) {
      return normalizeKey(decodeURIComponent(url.pathname.slice(supabasePrefix.length)));
    }

    return normalizeKey(decodeURIComponent(url.pathname));
  } catch {
    return null;
  }
}

export function collectMediaUrls(value: unknown, result = new Set<string>()): Set<string> {
  if (typeof value === 'string') {
    const candidate = value.trim();
    if (candidate.startsWith('/api/media?') || /^https?:\/\//i.test(candidate)) {
      result.add(candidate);
    }
  } else if (Array.isArray(value)) {
    for (const item of value) collectMediaUrls(item, result);
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectMediaUrls(item, result);
  }
  return result;
}

export function markdownImageUrls(markdown: unknown): Set<string> {
  const result = new Set<string>();
  if (typeof markdown !== 'string') return result;
  const pattern = /!\[[^\]]*]\(\s*<?([^\s)>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g;
  for (const match of markdown.matchAll(pattern)) {
    if (match[1]) result.add(match[1]);
  }
  return result;
}

export async function cleanupManagedMedia(
  oldValues: readonly unknown[],
  retainedValues: readonly unknown[] = []
): Promise<void> {
  const oldUrls = collectMediaUrls(oldValues);
  const retainedKeys = new Set(
    [...collectMediaUrls(retainedValues)]
      .map(extractManagedMediaKey)
      .filter((key): key is string => Boolean(key))
  );
  const keys = new Set(
    [...oldUrls]
      .map(extractManagedMediaKey)
      .filter((key): key is string => key !== null && !retainedKeys.has(key))
  );

  await Promise.allSettled(
    [...keys].map(async (key) => {
      try {
        await getStorage().deleteFile(key);
      } catch (error) {
        console.error(`Failed to clean up orphaned media ${key}:`, error);
      }
    })
  );
}
