import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCredentialGroups } from '../src/lib/credential-groups';

const databaseItems = [
  { id: 'db-award', type: 'award', title: '后台改名后的奖项' },
  { id: 'db-cert', type: 'certificate', title: '后台证书' },
];

const fallbackItems = [
  { id: 'fallback-award', type: 'award', title: '内置奖项' },
  { id: 'fallback-cert', type: 'certificate', title: '内置证书' },
];

test('successful database reads remain the single source of truth', () => {
  const result = resolveCredentialGroups(databaseItems, fallbackItems, false);
  assert.deepEqual(result.awards.map((item) => item.id), ['db-award']);
  assert.deepEqual(result.certs.map((item) => item.id), ['db-cert']);
});

test('an empty successful database result stays empty', () => {
  const result = resolveCredentialGroups([], fallbackItems, false);
  assert.deepEqual(result.awards, []);
  assert.deepEqual(result.certs, []);
});

test('fallback data is used only when the database query fails', () => {
  const result = resolveCredentialGroups([], fallbackItems, true);
  assert.deepEqual(result.awards.map((item) => item.id), ['fallback-award']);
  assert.deepEqual(result.certs.map((item) => item.id), ['fallback-cert']);
});
