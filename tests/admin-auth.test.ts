import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import {
  getAdminPassphrase,
  isAdminRequest,
  unauthorizedResponse,
} from '../src/lib/admin-auth';

function requestWithPass(pass: string) {
  return new NextRequest('http://localhost/api/admin/verify', {
    method: 'POST',
    headers: { 'x-admin-pass': pass },
  });
}

test('admin auth fails closed and compares valid credentials', async () => {
  const previous = process.env.ADMIN_PASSPHRASE;
  try {
    delete process.env.ADMIN_PASSPHRASE;
    assert.equal(getAdminPassphrase(), null);
    assert.equal(unauthorizedResponse().status, 503);

    process.env.ADMIN_PASSPHRASE = 'A-secure-random-passphrase-123456';
    assert.equal(isAdminRequest(requestWithPass(process.env.ADMIN_PASSPHRASE)), true);
    assert.equal(isAdminRequest(requestWithPass('wrong')), false);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PASSPHRASE;
    else process.env.ADMIN_PASSPHRASE = previous;
  }
});
