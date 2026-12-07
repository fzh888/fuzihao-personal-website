export const MAX_IMAGE_BYTES = 80 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 1024 * 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 100 * 1024 * 1024;
export const MAX_UPLOAD_REQUEST_BYTES = MAX_VIDEO_BYTES;

export type UploadKind = 'image' | 'video' | 'document';

const FOLDER_KINDS: Record<string, readonly UploadKind[]> = {
  articles: ['image'],
  credentials: ['image', 'document'],
  notes: ['image', 'video'],
  timeline: ['image', 'video', 'document'],
  wall: ['image', 'video'],
};

interface TypeRule {
  kind: UploadKind;
  mime: string;
  extensions: readonly string[];
  matches: (bytes: Buffer) => boolean;
}

const ascii = (bytes: Buffer, start: number, end: number) =>
  bytes.subarray(start, end).toString('ascii');

const isZip = (bytes: Buffer) => bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
const isOle = (bytes: Buffer) =>
  bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from('d0cf11e0a1b11ae1', 'hex'));
const isFtyp = (bytes: Buffer) => bytes.length >= 12 && ascii(bytes, 4, 8) === 'ftyp';

const TYPES: readonly TypeRule[] = [
  {
    kind: 'image',
    mime: 'image/jpeg',
    extensions: ['.jpg', '.jpeg'],
    matches: (bytes) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    kind: 'image',
    mime: 'image/png',
    extensions: ['.png'],
    matches: (bytes) =>
      bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')),
  },
  {
    kind: 'image',
    mime: 'image/gif',
    extensions: ['.gif'],
    matches: (bytes) => bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(ascii(bytes, 0, 6)),
  },
  {
    kind: 'image',
    mime: 'image/webp',
    extensions: ['.webp'],
    matches: (bytes) =>
      bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP',
  },
  {
    kind: 'image',
    mime: 'image/avif',
    extensions: ['.avif'],
    matches: (bytes) => isFtyp(bytes) && ['avif', 'avis'].includes(ascii(bytes, 8, 12)),
  },
  {
    kind: 'video',
    mime: 'video/mp4',
    extensions: ['.mp4'],
    matches: (bytes) => isFtyp(bytes) && ['isom', 'iso2', 'mp41', 'mp42', 'avc1'].includes(ascii(bytes, 8, 12)),
  },
  {
    kind: 'video',
    mime: 'video/quicktime',
    extensions: ['.mov'],
    matches: (bytes) => isFtyp(bytes) && ascii(bytes, 8, 12) === 'qt  ',
  },
  {
    kind: 'video',
    mime: 'video/webm',
    extensions: ['.webm'],
    matches: (bytes) =>
      bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex')),
  },
  {
    kind: 'document',
    mime: 'application/pdf',
    extensions: ['.pdf'],
    matches: (bytes) => bytes.length >= 5 && ascii(bytes, 0, 5) === '%PDF-',
  },
  {
    kind: 'document',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    extensions: ['.docx'],
    matches: isZip,
  },
  {
    kind: 'document',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extensions: ['.xlsx'],
    matches: isZip,
  },
  {
    kind: 'document',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    extensions: ['.pptx'],
    matches: isZip,
  },
  { kind: 'document', mime: 'application/msword', extensions: ['.doc'], matches: isOle },
  { kind: 'document', mime: 'application/vnd.ms-excel', extensions: ['.xls'], matches: isOle },
  {
    kind: 'document',
    mime: 'application/vnd.ms-powerpoint',
    extensions: ['.ppt'],
    matches: isOle,
  },
  {
    kind: 'document',
    mime: 'text/plain',
    extensions: ['.txt'],
    matches: (bytes) => !bytes.includes(0),
  },
  {
    kind: 'document',
    mime: 'text/csv',
    extensions: ['.csv'],
    matches: (bytes) => !bytes.includes(0),
  },
];

export interface UploadPolicy {
  folder: string;
  kind: UploadKind;
  extension: string;
  mime: string;
  maxFileBytes: number;
}

export type UploadValidation =
  | { ok: true; policy: UploadPolicy }
  | { ok: false; reason: 'unsupported' | 'too_large' };

function findRule(folder: string, fileName: string, declaredMime: string) {
  const allowedKinds = FOLDER_KINDS[folder];
  if (!allowedKinds) return null;

  const dot = fileName.lastIndexOf('.');
  const extension = dot >= 0 ? fileName.slice(dot).toLowerCase() : '';
  const rule = TYPES.find(
    (candidate) =>
      candidate.extensions.includes(extension) && allowedKinds.includes(candidate.kind)
  );
  if (!rule) return null;

  const declared = declaredMime.trim().toLowerCase();
  if (declared && declared !== 'application/octet-stream' && declared !== rule.mime) {
    return null;
  }

  return { rule, extension };
}

export function getUploadPolicy(
  folder: string,
  fileName: string,
  declaredMime: string
): UploadPolicy | null {
  const found = findRule(folder, fileName, declaredMime);
  if (!found) return null;

  const maxFileBytes =
    found.rule.kind === 'video'
      ? MAX_VIDEO_BYTES
      : found.rule.kind === 'document'
        ? MAX_DOCUMENT_BYTES
        : MAX_IMAGE_BYTES;

  return {
    folder,
    kind: found.rule.kind,
    extension: found.extension,
    mime: found.rule.mime,
    maxFileBytes,
  };
}

export function hasValidUploadHeader(policy: UploadPolicy, bytes: Buffer): boolean {
  const rule = TYPES.find(
    (candidate) =>
      candidate.mime === policy.mime && candidate.extensions.includes(policy.extension)
  );
  return Boolean(rule?.matches(bytes));
}

export function validateUpload(
  folder: string,
  fileName: string,
  declaredMime: string,
  bytes: Buffer
): UploadValidation {
  const policy = getUploadPolicy(folder, fileName, declaredMime);
  if (!policy || !hasValidUploadHeader(policy, bytes)) {
    return { ok: false, reason: 'unsupported' };
  }
  if (bytes.length > policy.maxFileBytes) return { ok: false, reason: 'too_large' };
  return { ok: true, policy };
}
