'use client';

import { adminFetch } from '@/components/admin-gate';

export type UploadFolder = 'articles' | 'credentials' | 'notes' | 'timeline' | 'wall';

export interface UploadResponse {
  success: boolean;
  error?: string;
  data?: {
    file_url: string;
    file_key: string;
    file_name: string;
    content_type: string;
  };
}

/** Stream the file as the raw request body instead of buffering a multipart copy. */
export async function uploadAdminFile(file: File, folder: UploadFolder) {
  const response = await adminFetch('/api/upload', {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
      'X-Upload-Folder': folder,
    },
    body: file,
  });

  const json = (await response.json()) as UploadResponse;
  return { response, json };
}
