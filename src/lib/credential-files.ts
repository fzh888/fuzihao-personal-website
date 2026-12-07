import { getMediaBucketName, getStorage } from '@/lib/storage';

export const CREDENTIAL_FILE_URL_TTL_SECONDS = 5 * 60;

/**
 * Extract the object key from a previously generated signed URL.
 * Older rows only stored the signed URL, so this lets them be re-signed
 * without requiring a database migration.
 */
function extractStorageKey(fileUrl: string): string | null {
  try {
    const url = new URL(fileUrl);
    let key = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const bucket = process.env.COZE_BUCKET_NAME;

    if (bucket && key.startsWith(`${bucket}/`)) {
      key = key.slice(bucket.length + 1);
    }

    const supabasePrefix = `storage/v1/object/sign/${getMediaBucketName()}/`;
    if (key.startsWith(supabasePrefix)) {
      key = key.slice(supabasePrefix.length);
    }

    return key || null;
  } catch {
    return null;
  }
}

/** Issue a short-lived credential attachment URL after the caller has passed an access gate. */
export async function signCredentialFileUrl(fileUrl: string | null): Promise<string | null> {
  if (!fileUrl) return null;

  const key = extractStorageKey(fileUrl);
  if (!key) return null;

  try {
    return await getStorage().generatePresignedUrl({
      key,
      expireTime: CREDENTIAL_FILE_URL_TTL_SECONDS,
    });
  } catch {
    return null;
  }
}
