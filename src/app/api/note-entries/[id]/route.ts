import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { normalizeWallMedia } from "@/lib/wall-media";
import { cleanupManagedMedia } from "@/lib/stored-media";

export const dynamic = "force-dynamic";

const FIELDS = "id, subject_id, title, content, media, note_date, created_at, updated_at";

/** 修改笔记并重新发布（需管理口令） */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body.title !== undefined) {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title) {
        return NextResponse.json({ success: false, error: "笔记标题不能为空" }, { status: 400 });
      }
      patch.title = title.slice(0, 200);
    }

    if (body.content !== undefined) {
      patch.content =
        typeof body.content === "string" && body.content.trim().length > 0
          ? body.content
          : null;
    }

    if (body.media !== undefined) {
      patch.media = normalizeWallMedia(body.media);
    }

    if (body.subject_id !== undefined) {
      const subjectId = typeof body.subject_id === "string" ? body.subject_id.trim() : "";
      if (!subjectId) {
        return NextResponse.json({ success: false, error: "请选择科目" }, { status: 400 });
      }
      patch.subject_id = subjectId;
    }

    if (body.note_date !== undefined) {
      const parsed = new Date(String(body.note_date));
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json({ success: false, error: "日期格式非法" }, { status: 400 });
      }
      patch.note_date = parsed.toISOString();
    }

    const { data: existing, error: existingError } = await getDb()
      .from("note_entries")
      .select("media")
      .eq("id", id)
      .maybeSingle();
    if (existingError) throw new Error(`查询失败: ${existingError.message}`);
    if (!existing) {
      return NextResponse.json({ success: false, error: "笔记不存在" }, { status: 404 });
    }

    const { data, error } = await getDb()
      .from("note_entries")
      .update(patch)
      .eq("id", id)
      .select(FIELDS)
      .maybeSingle();

    if (error) {
      if (error.code === "23503") {
        return NextResponse.json({ success: false, error: "所选科目不存在" }, { status: 400 });
      }
      throw new Error(`更新失败: ${error.message}`);
    }
    if (!data) {
      return NextResponse.json({ success: false, error: "笔记不存在" }, { status: 404 });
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

/** 删除笔记（需管理口令） */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const { id } = await params;
    const { data: existing, error: existingError } = await getDb()
      .from("note_entries")
      .select("media")
      .eq("id", id)
      .maybeSingle();
    if (existingError) throw new Error(`查询失败: ${existingError.message}`);
    if (!existing) {
      return NextResponse.json({ success: false, error: "笔记不存在" }, { status: 404 });
    }

    const { error } = await getDb().from("note_entries").delete().eq("id", id);
    if (error) throw new Error(`删除失败: ${error.message}`);

    await cleanupManagedMedia([existing.media]);

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "删除失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
