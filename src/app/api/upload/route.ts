import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { getStorage } from "@/lib/storage";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { internalMediaUrl } from "@/lib/media-url";
import { enforceRateLimits } from "@/lib/rate-limit";
import {
  getUploadPolicy,
  hasValidUploadHeader,
  MAX_DOCUMENT_BYTES,
  MAX_IMAGE_BYTES,
  MAX_UPLOAD_REQUEST_BYTES,
  MAX_VIDEO_BYTES,
} from "@/lib/upload-policy";

export const maxDuration = 3600;

class UploadTooLargeError extends Error {}

function tooLargeResponse() {
  return NextResponse.json(
    {
      success: false,
      error: `文件过大；图片最多 ${MAX_IMAGE_BYTES / 1024 / 1024} MiB，视频最多 ${MAX_VIDEO_BYTES / 1024 / 1024} MiB，文档最多 ${MAX_DOCUMENT_BYTES / 1024 / 1024} MiB`,
    },
    { status: 413 }
  );
}

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimits(request, [
    { scope: 'upload-minute', limit: 10, windowSeconds: 60 },
    { scope: 'upload-hour', limit: 100, windowSeconds: 3600 },
  ]);
  if (limited) return limited;

  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const folder = (request.headers.get("x-upload-folder") ?? "timeline").toLowerCase();
    const encodedName = request.headers.get("x-file-name");
    if (!encodedName) {
      return NextResponse.json({ success: false, error: "缺少文件名" }, { status: 400 });
    }

    let fileName: string;
    try {
      fileName = decodeURIComponent(encodedName);
    } catch {
      return NextResponse.json({ success: false, error: "文件名编码非法" }, { status: 400 });
    }
    if (!fileName || fileName.length > 255) {
      return NextResponse.json({ success: false, error: "文件名长度非法" }, { status: 400 });
    }

    const declaredMime = (request.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const policy = getUploadPolicy(folder, fileName, declaredMime);
    if (!policy) {
      return NextResponse.json(
        { success: false, error: "文件类型不受支持，或文件内容与扩展名不一致" },
        { status: 415 }
      );
    }
    const uploadPolicy = policy;

    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > uploadPolicy.maxFileBytes) {
      return tooLargeResponse();
    }
    if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_REQUEST_BYTES) {
      return tooLargeResponse();
    }

    const body = request.body;
    if (!body) {
      return NextResponse.json({ success: false, error: "未提供文件" }, { status: 400 });
    }

    const reader = body.getReader();
    const prefixChunks: Uint8Array[] = [];
    let prefixLength = 0;
    let totalBytes = 0;
    let ended = false;

    while (prefixLength < 64) {
      const chunk = await reader.read();
      if (chunk.done) {
        ended = true;
        break;
      }
      if (!chunk.value) continue;
      totalBytes += chunk.value.byteLength;
      if (totalBytes > uploadPolicy.maxFileBytes) {
        await reader.cancel();
        return tooLargeResponse();
      }
      prefixChunks.push(chunk.value);
      prefixLength += chunk.value.byteLength;
    }

    const prefix = Buffer.concat(prefixChunks.map((chunk) => Buffer.from(chunk)));
    if (!hasValidUploadHeader(uploadPolicy, prefix)) {
      await reader.cancel();
      return NextResponse.json(
        { success: false, error: "文件类型不受支持，或文件内容与扩展名不一致" },
        { status: 415 }
      );
    }

    // 防御同名覆盖：key 加时间戳 + 随机串，原始文件名仍通过 file_name 返回给前端展示
    const safeName = fileName.replace(/[^\w.\-\u4e00-\u9fa5]+/g, "_").slice(-80) || "file";
    const uniquePrefix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    async function* readRemainingBody() {
      let completed = false;
      try {
        for (const chunk of prefixChunks) yield chunk;
        if (ended) {
          completed = true;
          return;
        }
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) {
            completed = true;
            return;
          }
          if (!chunk.value) continue;
          totalBytes += chunk.value.byteLength;
          if (totalBytes > uploadPolicy.maxFileBytes) {
            throw new UploadTooLargeError();
          }
          yield chunk.value;
        }
      } finally {
        if (!completed) await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
    }

    const fileKey = await getStorage().streamUploadFile({
      stream: Readable.from(readRemainingBody()),
      fileName: `${folder}/${uniquePrefix}-${safeName}`,
      contentType: uploadPolicy.mime,
      contentLength:
        Number.isFinite(contentLength) && contentLength > 0 ? contentLength : undefined,
    });

    // 私密证书只返回短时上传回执；公开媒体保存稳定的代理地址，
    // 每次读取时由 /api/media 重新签发 5 分钟对象 URL。
    const fileUrl =
      folder === "credentials"
        ? await getStorage().generatePresignedUrl({ key: fileKey, expireTime: 600 })
        : internalMediaUrl(fileKey);

    return NextResponse.json({
      success: true,
      data: {
        file_url: fileUrl,
        file_key: fileKey,
        file_name: fileName,
        content_type: uploadPolicy.mime,
      },
    });
  } catch (error) {
    if (error instanceof UploadTooLargeError) return tooLargeResponse();
    const message = error instanceof Error ? error.message : "上传失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
