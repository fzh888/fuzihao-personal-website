import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectMediaUrls,
  extractManagedMediaKey,
  markdownImageUrls,
} from '../src/lib/stored-media';

test('managed media keys are extracted from the stable media proxy', () => {
  assert.equal(
    extractManagedMediaKey('/api/media?key=timeline%2Ffile-one.png'),
    'timeline/file-one.png'
  );
  assert.equal(
    extractManagedMediaKey('/api/media?key=articles%2Fnest%2Ffile-two.jpg'),
    'articles/nest/file-two.jpg'
  );
});

test('invalid and external media URLs are not deleted', () => {
  assert.equal(extractManagedMediaKey('/api/media?key=..%2Fsecret'), null);
  assert.equal(extractManagedMediaKey('/api/media?key=unknown%2Ffile.png'), null);
  assert.equal(extractManagedMediaKey('https://example.com/timeline/file.png'), null);
});

test('media objects and markdown images produce deduplicated URL sets', () => {
  const media = collectMediaUrls([
    { url: '/api/media?key=timeline%2Fa.png', type: 'image' },
    {
      url: '/api/media?key=timeline%2Fb.mp4',
      type: 'video',
      poster: '/api/media?key=timeline%2Fa.png',
    },
  ]);
  assert.deepEqual([...media].sort(), [
    '/api/media?key=timeline%2Fa.png',
    '/api/media?key=timeline%2Fb.mp4',
  ]);

  const images = markdownImageUrls(
    '![one](/api/media?key=articles%2Fone.png)\n![two](https://example.com/two.png)'
  );
  assert.equal(images.size, 2);
});
