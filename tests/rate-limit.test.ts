import assert from 'node:assert/strict';
import test from 'node:test';
import {
  consumeLocalRateLimit,
  localRateLimitBucketKey,
} from '../src/lib/rate-limit-store';

test('local rate limit blocks requests after the configured threshold', () => {
  const request = new Request('https://example.test/api', {
    headers: { 'x-forwarded-for': '203.0.113.90' },
  });
  const rule = { scope: `test-${Date.now()}`, limit: 2, windowSeconds: 60 };
  const key = localRateLimitBucketKey(request, rule);

  assert.equal(consumeLocalRateLimit(key, rule).allowed, true);
  assert.equal(consumeLocalRateLimit(key, rule).allowed, true);
  const blocked = consumeLocalRateLimit(key, rule);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfter >= 1);
});

test('rate limit keys separate IP and user identities without storing raw values', () => {
  const request = new Request('https://example.test/api', {
    headers: { 'x-forwarded-for': '203.0.113.91' },
  });
  const first = localRateLimitBucketKey(request, {
    scope: `identity-${Date.now()}`,
    limit: 5,
    windowSeconds: 60,
    identity: 'user-a',
  });
  const second = localRateLimitBucketKey(request, {
    scope: `identity-${Date.now()}`,
    limit: 5,
    windowSeconds: 60,
    identity: 'user-b',
  });

  assert.notEqual(first, second);
  assert.equal(first.includes('203.0.113.91'), false);
});
