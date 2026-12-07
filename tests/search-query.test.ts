import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_SEARCH_QUERY_LENGTH,
  normalizeSearchQuery,
  searchLikePattern,
} from '../src/lib/search-query';

test('search queries trim whitespace and preserve normal Chinese text', () => {
  assert.equal(normalizeSearchQuery('  工业 机器人  '), '工业 机器人');
});

test('search queries remove PostgREST filter punctuation', () => {
  assert.equal(normalizeSearchQuery('a,b%_"c"()\\d'), 'a b c d');
});

test('search queries are capped and empty values stay empty', () => {
  assert.equal(normalizeSearchQuery('x'.repeat(150)).length, MAX_SEARCH_QUERY_LENGTH);
  assert.equal(normalizeSearchQuery(null), '');
  assert.equal(searchLikePattern('   '), '');
  assert.equal(searchLikePattern('PLC'), '%PLC%');
});
