import type { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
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
  const endpoint = process.env.COZE_BUCKET_ENDPOINT_URL?.trim();
  const bucketName = process.env.COZE_BUCKET_NAME?.trim();
  if (!endpoint || !bucketName) {
    throw new Error('Coze bucket endpoint or name is not configured');
  }

  const client = new S3Client({
    endpoint,
    region: 'cn-beijing',
    forcePathStyle: true,
  });

  return {
    async streamUploadFile({ stream, fileName, contentType, contentLength }) {
      const upload = new Upload({
        client,
        params: {
          Bucket: bucketName,
          Key: fileName,
          Body: stream,
          ContentType: contentType,
          ...(contentLength && contentLength > 0
            ? { ContentLength: contentLength }
            : {}),
        },
      });
      await upload.done();
      return fileName;
    },
    generatePresignedUrl: ({ key, expireTime }) =>
      getSignedUrl(
        client,
        new GetObjectCommand({ Bucket: bucketName, Key: key }),
        { expiresIn: expireTime }
      ),
    async deleteFile(key) {
      await client.send(
        new DeleteObjectCommand({ Bucket: bucketName, Key: key })
      );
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
