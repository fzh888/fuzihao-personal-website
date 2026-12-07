import test from 'node:test';
import assert from 'node:assert/strict';
import { internalMediaUrl, isAllowedMediaUrl } from '../src/lib/media-url';

test('media URLs allow internal proxy and explicitly configured hosts only', () => {
  const previous = process.env.NEXT_PUBLIC_MEDIA_ALLOWED_HOSTS;
  process.env.NEXT_PUBLIC_MEDIA_ALLOWED_HOSTS = 'media.example.com';
  try {
    assert.equal(
      isAllowedMediaUrl(internalMediaUrl('wall/photo.png')),
      true
    );
    assert.equal(
      isAllowedMediaUrl('https://media.example.com/photo.png'),
      true
    );
    assert.equal(
      isAllowedMediaUrl('https://evil.example/photo.png'),
      false
    );
    assert.equal(
      isAllowedMediaUrl('http://media.example.com.evil.test/photo.png'),
      false
    );
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_MEDIA_ALLOWED_HOSTS;
    else process.env.NEXT_PUBLIC_MEDIA_ALLOWED_HOSTS = previous;
  }
});
