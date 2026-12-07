import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accessTokenFor,
  beijingDateKey,
  inviteCodeFor,
  verifyAccessToken,
} from '../src/lib/diary-invite';

test('diary codes rotate by Beijing date and tokens expire by date', async () => {
  const previous = process.env.DIARY_INVITE_SECRET;
  process.env.DIARY_INVITE_SECRET = '0123456789abcdef0123456789abcdef';
  try {
    const now = new Date('2026-12-02T03:00:00.000Z');
    const nextDay = new Date('2026-12-03T03:00:00.000Z');
    const dateKey = beijingDateKey(now);
    const code = await inviteCodeFor(dateKey);
    const token = await accessTokenFor(dateKey);

    assert.match(code, /^[A-Z2-9]{6}$/);
    assert.equal(await verifyAccessToken(token, now), true);
    assert.equal(await verifyAccessToken(token, nextDay), false);
  } finally {
    if (previous === undefined) delete process.env.DIARY_INVITE_SECRET;
    else process.env.DIARY_INVITE_SECRET = previous;
  }
});
