import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { cleanupManagedMedia } from "@/lib/stored-media";

export const dynamic = "force-dynamic";

/** 科目详情（公开只读） */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { data, error } = await getDb()
      .from("note_subjects")
      .select("id, name, summary, sort_order, created_at")
      .eq("id", id)
      .maybeSingle();

    if (error) throw new Error(`查询失败: ${error.message}`);
    if (!data) {
      return NextResponse.json({ success: false, error: "科目不存在" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "查询失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 修改科目（需管理口令） */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;

    const patch: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name) {
        return NextResponse.json({ success: false, error: "科目名称不能为空" }, { status: 400 });
      }
      patch.name = name.slice(0, 120);
    }

    if (body.summary !== undefined) {
      patch.summary =
        typeof body.summary === "string" && body.summary.trim().length > 0
          ? body.summary.trim()
          : null;
    }

    if (body.sort_order !== undefined) {
      const order = Number(body.sort_order);
      if (!Number.isFinite(order)) {
        return NextResponse.json({ success: false, error: "排序值非法" }, { status: 400 });
      }
      patch.sort_order = Math.trunc(order);
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ success: false, error: "没有需要更新的字段" }, { status: 400 });
    }

    const { data, error } = await getDb()
      .from("note_subjects")
      .update(patch)
      .eq("id", id)
      .select("id, name, summary, sort_order, created_at")
      .maybeSingle();

    if (error) throw new Error(`更新失败: ${error.message}`);
    if (!data) {
      return NextResponse.json({ success: false, error: "科目不存在" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "更新失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 删除科目及其全部笔记（需管理口令） */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const { id } = await params;
    const db = getDb();

    const { data: notes, error: notesError } = await db
      .from("note_entries")
      .select("media")
      .eq("subject_id", id);
    if (notesError) throw new Error(`查询笔记附件失败: ${notesError.message}`);

    // note_entries.subject_id 外键使用 ON DELETE CASCADE，单条 DELETE 即原子完成级联。
    const { error } = await db.from("note_subjects").delete().eq("id", id);
    if (error) throw new Error(`删除失败: ${error.message}`);

    await cleanupManagedMedia((notes ?? []).map((note) => note.media));

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "删除失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
