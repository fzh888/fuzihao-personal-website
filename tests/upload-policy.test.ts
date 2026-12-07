import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getUploadPolicy,
  hasValidUploadHeader,
  MAX_DOCUMENT_BYTES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  validateUpload,
} from '../src/lib/upload-policy';

const png = Buffer.from('89504e470d0a1a0a00000000', 'hex');
const mp4 = Buffer.from('000000186674797069736f6d', 'hex');

test('upload limits match the configured public contract', () => {
  assert.equal(MAX_IMAGE_BYTES, 80 * 1024 * 1024);
  assert.equal(MAX_VIDEO_BYTES, 1024 * 1024 * 1024);
  assert.equal(MAX_DOCUMENT_BYTES, 100 * 1024 * 1024);
});

test('upload validation accepts known magic bytes and rejects spoofing', () => {
  const image = getUploadPolicy('wall', 'image.png', 'image/png');
  const video = getUploadPolicy('wall', 'clip.mp4', 'video/mp4');
  assert.ok(image);
  assert.ok(video);
  assert.equal(hasValidUploadHeader(image, png), true);
  assert.equal(hasValidUploadHeader(video, mp4), true);
  assert.equal(getUploadPolicy('wall', 'evil.svg', 'image/svg+xml'), null);
  assert.equal(getUploadPolicy('wall', 'fake.png', 'image/jpeg'), null);
  assert.equal(validateUpload('wall', 'fake.png', 'image/png', Buffer.from([0xff, 0xd8])).ok, false);
});
