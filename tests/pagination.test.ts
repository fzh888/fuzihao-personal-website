import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PAGE_SIZE,
  paginationMeta,
  parsePagination,
} from '../src/lib/pagination';

test('pagination normalizes invalid and oversized values', () => {
  const parsed = parsePagination(
    new URLSearchParams({ page: '0', pageSize: '999' }),
    24
  );
  assert.equal(parsed.page, 1);
  assert.equal(parsed.pageSize, MAX_PAGE_SIZE);
  assert.equal(parsed.from, 0);
  assert.equal(parsed.to, MAX_PAGE_SIZE - 1);
});

test('pagination calculates stable metadata', () => {
  const parsed = parsePagination(
    new URLSearchParams({ page: '3', pageSize: '9' }),
    9
  );
  assert.deepEqual(paginationMeta(parsed, 25), {
    page: 3,
    pageSize: 9,
    total: 25,
    totalPages: 3,
    hasPrevious: true,
    hasNext: false,
  });
});
