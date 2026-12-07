import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { isAllowedMediaUrl } from "@/lib/media-url";
import {
  cleanupManagedMedia,
  markdownImageUrls,
} from "@/lib/stored-media";

const DETAIL_FIELDS =
  "id, title, summary, content, cover_url, tags, status, published_at, created_at, updated_at";

/** 文章详情：草稿仅管理员可读 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { data, error } = await getDb()
      .from("articles")
      .select(DETAIL_FIELDS)
      .eq("id", id)
      .maybeSingle();

    if (error) throw new Error(`查询失败: ${error.message}`);
    if (!data) {
      return NextResponse.json({ success: false, error: "文章不存在" }, { status: 404 });
    }

    const article = data as { status?: string } & Record<string, unknown>;
    if (article.status !== "published" && !isAdminRequest(request)) {
      return NextResponse.json({ success: false, error: "文章不存在" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "查询失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 更新文章（需管理口令） */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();
  try {
    const { id } = await params;
    const body = await request.json();
    const { title, summary, content, cover_url, tags, status, published_at } = body;

    if (status !== undefined && !["draft", "published"].includes(status)) {
      return NextResponse.json(
        { success: false, error: "status 必须为 draft 或 published" },
        { status: 400 }
      );
    }

    if (cover_url && !isAllowedMediaUrl(cover_url)) {
      return NextResponse.json(
        { success: false, error: "封面图片域名不在允许列表中" },
        { status: 400 }
      );
    }

    const { data: existing, error: existingError } = await getDb()
      .from("articles")
      .select("cover_url, content")
      .eq("id", id)
      .maybeSingle();
    if (existingError) throw new Error(`查询失败: ${existingError.message}`);
    if (!existing) {
      return NextResponse.json({ success: false, error: "文章不存在" }, { status: 404 });
    }

    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (title !== undefined) updateData.title = title;
    if (summary !== undefined) updateData.summary = summary || null;
    if (content !== undefined) updateData.content = content || null;
    if (cover_url !== undefined) updateData.cover_url = cover_url || null;
    if (tags !== undefined) updateData.tags = tags || null;
    if (status !== undefined) updateData.status = status;
    if (published_at !== undefined && published_at) updateData.published_at = published_at;

    const { data, error } = await getDb()
      .from("articles")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (error) throw new Error(`更新失败: ${error.message}`);

    await cleanupManagedMedia(
      [existing.cover_url, ...markdownImageUrls(existing.content)],
      [
        updateData.cover_url !== undefined ? updateData.cover_url : existing.cover_url,
        ...markdownImageUrls(
          updateData.content !== undefined ? updateData.content : existing.content
        ),
      ]
    );

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "更新失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 删除文章（需管理口令） */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();
  try {
    const { id } = await params;
    const { data: existing, error: existingError } = await getDb()
      .from("articles")
      .select("cover_url, content")
      .eq("id", id)
      .maybeSingle();
    if (existingError) throw new Error(`查询失败: ${existingError.message}`);
    if (!existing) {
      return NextResponse.json({ success: false, error: "文章不存在" }, { status: 404 });
    }

    const { error } = await getDb().from("articles").delete().eq("id", id);

    if (error) throw new Error(`删除失败: ${error.message}`);

    await cleanupManagedMedia([
      existing.cover_url,
      ...markdownImageUrls(existing.content),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "删除失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
