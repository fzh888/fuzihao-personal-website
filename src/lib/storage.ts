import type { Readable } from 'node:stream';
import { S3Storage } from 'coze-coding-dev-sdk';
import { getDb } from '@/lib/supabase';

const DEFAULT_SUPABASE_BUCKET = 'site-media';

interface UploadFileOptions {
  stream: Readable;
  fileName: string;
  contentType: string;
  contentLength?: number;
}

interface SignedUrlOptions {
  key: string;
  expireTime: number;
}

interface MediaStorage {
  streamUploadFile(options: UploadFileOptions): Promise<string>;
  generatePresignedUrl(options: SignedUrlOptions): Promise<string>;
  deleteFile(key: string): Promise<void>;
}

let cached: MediaStorage | null = null;
let supabaseBucketReady: Promise<void> | null = null;

export function getMediaBucketName(): string {
  return process.env.SUPABASE_STORAGE_BUCKET?.trim() || DEFAULT_SUPABASE_BUCKET;
}

function createCozeStorage(): MediaStorage {
  const storage = new S3Storage({
    endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
    accessKey: '',
    secretKey: '',
    bucketName: process.env.COZE_BUCKET_NAME,
    region: 'cn-beijing',
  });
  return {
    streamUploadFile: ({ stream, fileName, contentType }) =>
      storage.streamUploadFile({ stream, fileName, contentType }),
    generatePresignedUrl: ({ key, expireTime }) =>
      storage.generatePresignedUrl({ key, expireTime }),
    async deleteFile(key) {
      const deleted = await storage.deleteFile({ fileKey: key });
      if (!deleted) throw new Error(`Failed to delete storage object: ${key}`);
    },
  };
}

function isMissingBucket(error: { statusCode?: string | number; message?: string }): boolean {
  return (
    String(error.statusCode ?? '') === '404' ||
    /not found|does not exist/i.test(error.message ?? '')
  );
}

function normalizeStorageError(error: { message: string }): Error {
  if (/exceeded the maximum allowed size/i.test(error.message)) {
    return new Error(
      '文件超过当前 Supabase 项目的存储上限。免费项目最大 50 MB；更大的视频需要在 Supabase 套餐中将全局文件大小上限提高，或配置 COZE_BUCKET_NAME。'
    );
  }
  return new Error(error.message);
}

async function ensureSupabaseBucket(): Promise<void> {
  if (!process.env.COZE_SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Supabase service role key is not configured');
  }

  const client = getDb();
  const bucket = getMediaBucketName();
  const { data, error } = await client.storage.getBucket(bucket);
  if (data) return;
  if (error && !isMissingBucket(error)) throw error;

  const { error: createError } = await client.storage.createBucket(bucket, {
    public: false,
  });
  if (createError && !/already exists|duplicate/i.test(createError.message)) {
    throw createError;
  }
}

function createSupabaseStorage(): MediaStorage {
  return {
    async streamUploadFile({ stream, fileName, contentType, contentLength }) {
      if (!supabaseBucketReady) {
        supabaseBucketReady = ensureSupabaseBucket().catch((error) => {
          supabaseBucketReady = null;
          throw error;
        });
      }
      await supabaseBucketReady;

      const { data, error } = await getDb()
        .storage.from(getMediaBucketName())
        .upload(fileName, stream, {
          contentType,
          cacheControl: '3600',
          upsert: false,
          headers:
            contentLength && contentLength > 0
              ? { 'content-length': String(contentLength) }
              : undefined,
        });
      if (error) throw normalizeStorageError(error);
      return data.path;
    },

    async generatePresignedUrl({ key, expireTime }) {
      const { data, error } = await getDb()
        .storage.from(getMediaBucketName())
        .createSignedUrl(key, expireTime);
      if (error) throw normalizeStorageError(error);
      return data.signedUrl;
    },

    async deleteFile(key) {
      const { error } = await getDb()
        .storage.from(getMediaBucketName())
        .remove([key]);
      if (error) throw normalizeStorageError(error);
    },
  };
}

/**
 * Lazily select the configured object store. Coze S3 remains the primary
 * backend; Supabase Storage is used when the Coze bucket is not configured.
 */
export function getStorage(): MediaStorage {
  if (!cached) {
    cached =
      process.env.COZE_BUCKET_ENDPOINT_URL && process.env.COZE_BUCKET_NAME
        ? createCozeStorage()
        : createSupabaseStorage();
  }
  return cached;
}
