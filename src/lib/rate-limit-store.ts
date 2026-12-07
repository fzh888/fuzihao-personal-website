export interface RateLimitRule {
  scope: string;
  limit: number;
  windowSeconds: number;
  identity?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
}

interface LocalBucket {
  count: number;
  resetAt: number;
}

const localBuckets = new Map<string, LocalBucket>();

function clientAddress(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip')?.trim() ||
    request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

export function rateLimitIdentity(request: Request, rule: RateLimitRule): string {
  return `${clientAddress(request)}\n${rule.identity ?? ''}`;
}

function stableHash(value: string): string {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  return `${(first >>> 0).toString(36)}${(second >>> 0).toString(36)}`;
}

export function localRateLimitBucketKey(request: Request, rule: RateLimitRule): string {
  return `${rule.scope}:${stableHash(rateLimitIdentity(request, rule))}`;
}

export function consumeLocalRateLimit(
  key: string,
  rule: RateLimitRule
): RateLimitResult {
  const now = Date.now();
  const windowMs = rule.windowSeconds * 1000;
  let bucket = localBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 1, resetAt: now + windowMs };
    localBuckets.set(key, bucket);
  } else {
    bucket.count += 1;
  }

  if (localBuckets.size > 5000) {
    for (const [entryKey, entry] of localBuckets) {
      if (entry.resetAt <= now) localBuckets.delete(entryKey);
    }
  }

  return {
    allowed: bucket.count <= rule.limit,
    remaining: Math.max(rule.limit - bucket.count, 0),
    retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}
