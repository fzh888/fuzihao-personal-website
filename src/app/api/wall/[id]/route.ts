import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { normalizeWallMedia } from "@/lib/wall-media";
import { cleanupManagedMedia } from "@/lib/stored-media";

/** 更新一条吐槽（需管理口令） */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const { id } = await params;
    const body = await request.json();
    const patch: Record<string, unknown> = {};

    if (typeof body.content === "string") {
      const content = body.content.trim();
      if (!content) {
        return NextResponse.json(
          { success: false, error: "content 不能为空" },
          { status: 400 }
        );
      }
      patch.content = content;
    }

    if (typeof body.author === "string") {
      patch.author = body.author.trim() || "匿名";
    }

    if (typeof body.created_at === "string" && body.created_at.trim()) {
      const time = Date.parse(body.created_at);
      if (Number.isNaN(time)) {
        return NextResponse.json(
          { success: false, error: "created_at 不是合法时间" },
          { status: 400 }
        );
      }
      patch.created_at = new Date(time).toISOString();
    }

    if (typeof body.tag === "string") {
      patch.tag = body.tag.trim() || null;
    }

    if (body.media !== undefined) {
      patch.media = normalizeWallMedia(body.media);
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ success: false, error: "没有需要更新的字段" }, { status: 400 });
    }

    const { data: existing, error: existingError } = await getDb()
      .from("wall_posts")
      .select("media")
      .eq("id", id)
      .maybeSingle();
    if (existingError) throw new Error(`查询失败: ${existingError.message}`);
    if (!existing) {
      return NextResponse.json({ success: false, error: "记录不存在" }, { status: 404 });
    }

    const { data, error } = await getDb()
      .from("wall_posts")
      .update(patch)
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) throw new Error(`更新失败: ${error.message}`);
    if (!data) {
      return NextResponse.json({ success: false, error: "记录不存在" }, { status: 404 });
    }

    await cleanupManagedMedia(
      [existing.media],
      [patch.media !== undefined ? patch.media : existing.media]
    );

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "更新失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 删除一条吐槽（需管理口令） */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const { id } = await params;
    const { data: existing, error: existingError } = await getDb()
      .from("wall_posts")
      .select("media")
      .eq("id", id)
      .maybeSingle();
    if (existingError) throw new Error(`查询失败: ${existingError.message}`);
    if (!existing) {
      return NextResponse.json({ success: false, error: "记录不存在" }, { status: 404 });
    }

    const { error } = await getDb().from("wall_posts").delete().eq("id", id);
    if (error) throw new Error(`删除失败: ${error.message}`);

    await cleanupManagedMedia([existing.media]);

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "删除失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
