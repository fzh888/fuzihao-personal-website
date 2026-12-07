import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeCredentialDate } from '../src/lib/credential-date';

test('empty credential dates become null', () => {
  assert.deepEqual(normalizeCredentialDate(''), { ok: true, value: null });
  assert.deepEqual(normalizeCredentialDate('   '), { ok: true, value: null });
  assert.deepEqual(normalizeCredentialDate(null), { ok: true, value: null });
});

test('partial and full dates normalize to PostgreSQL date format', () => {
  assert.deepEqual(normalizeCredentialDate('2024'), { ok: true, value: '2024-01-01' });
  assert.deepEqual(normalizeCredentialDate('2024.06'), { ok: true, value: '2024-06-01' });
  assert.deepEqual(normalizeCredentialDate('2024-6-8'), { ok: true, value: '2024-06-08' });
  assert.deepEqual(normalizeCredentialDate('2024年6月8日'), {
    ok: true,
    value: '2024-06-08',
  });
});

test('invalid credential dates are rejected', () => {
  assert.equal(normalizeCredentialDate('2024.13').ok, false);
  assert.equal(normalizeCredentialDate('2024-02-30').ok, false);
  assert.equal(normalizeCredentialDate('not-a-date').ok, false);
});
