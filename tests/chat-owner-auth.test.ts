import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createChatOwnerToken,
  verifyChatOwnerToken,
} from '../src/lib/chat-owner-auth';

test('chat owner token requires the configured admin passphrase', () => {
  const previous = process.env.ADMIN_PASSPHRASE;
  delete process.env.ADMIN_PASSPHRASE;
  try {
    assert.equal(createChatOwnerToken(), null);
    assert.equal(verifyChatOwnerToken('invalid'), false);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PASSPHRASE;
    else process.env.ADMIN_PASSPHRASE = previous;
  }
});

test('chat owner token verifies, expires, and rejects tampering', () => {
  const previous = process.env.ADMIN_PASSPHRASE;
  process.env.ADMIN_PASSPHRASE = 'a-secure-admin-passphrase-for-tests';
  try {
    const token = createChatOwnerToken();
    assert.ok(token);
    assert.equal(verifyChatOwnerToken(token ?? undefined), true);
    assert.equal(verifyChatOwnerToken(`${token}x`), false);

    const expired = createChatOwnerToken(Date.now() - 13 * 60 * 60 * 1000);
    assert.equal(verifyChatOwnerToken(expired ?? undefined), false);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PASSPHRASE;
    else process.env.ADMIN_PASSPHRASE = previous;
  }
});
