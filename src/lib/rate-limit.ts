import 'server-only';
import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import {
  consumeLocalRateLimit,
  rateLimitIdentity,
  type RateLimitResult,
  type RateLimitRule,
} from '@/lib/rate-limit-store';

let databaseRetryAt = 0;

function databaseBucketKey(request: Request, rule: RateLimitRule): string {
  const secret =
    process.env.RATE_LIMIT_SECRET?.trim() ||
    process.env.ADMIN_PASSPHRASE?.trim() ||
    'banana-local-rate-limit';
  const digest = createHmac('sha256', secret)
    .update(rateLimitIdentity(request, rule))
    .digest('base64url');
  return `${rule.scope}:${digest}`;
}

async function consumeDatabase(
  key: string,
  rule: RateLimitRule
): Promise<RateLimitResult | null> {
  if (!process.env.COZE_SUPABASE_SERVICE_ROLE_KEY || Date.now() < databaseRetryAt) {
    return null;
  }

  try {
    const { data, error } = await getSupabaseClient()
      .rpc('consume_rate_limit', {
        p_key: key,
        p_limit: rule.limit,
        p_window_seconds: rule.windowSeconds,
      })
      .single();
    if (error || !data) throw error ?? new Error('rate limit RPC returned no data');

    const row = data as {
      allowed: boolean;
      remaining: number;
      retry_after: number;
    };
    return {
      allowed: row.allowed,
      remaining: row.remaining,
      retryAfter: row.retry_after,
    };
  } catch {
    databaseRetryAt = Date.now() + 60_000;
    return null;
  }
}

export async function enforceRateLimits(
  request: Request,
  rules: readonly RateLimitRule[]
): Promise<NextResponse | null> {
  for (const rule of rules) {
    const key = databaseBucketKey(request, rule);
    const result =
      (await consumeDatabase(key, rule)) ?? consumeLocalRateLimit(key, rule);
    if (result.allowed) continue;

    const response = NextResponse.json(
      { success: false, error: '请求过于频繁，请稍后重试' },
      { status: 429 }
    );
    response.headers.set('Retry-After', String(result.retryAfter));
    response.headers.set('X-RateLimit-Limit', String(rule.limit));
    response.headers.set('X-RateLimit-Remaining', '0');
    return response;
  }
  return null;
}
