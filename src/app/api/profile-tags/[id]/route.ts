import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

const MAX_LABEL_LENGTH = 60;

/** 修改标签文字（需管理口令） */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const label = typeof body.label === "string" ? body.label.trim() : "";

    if (!label) {
      return NextResponse.json({ success: false, error: "标签内容不能为空" }, { status: 400 });
    }
    if (label.length > MAX_LABEL_LENGTH) {
      return NextResponse.json(
        { success: false, error: `标签不能超过 ${MAX_LABEL_LENGTH} 个字符` },
        { status: 400 }
      );
    }

    const { data, error } = await getDb()
      .from("profile_tags")
      .update({ label })
      .eq("id", id)
      .select("id, label, sort_order, created_at")
      .single();

    if (error?.code === "23505") {
      return NextResponse.json({ success: false, error: "该标签已存在" }, { status: 409 });
    }
    if (error) {
      return NextResponse.json({ success: false, error: "未找到该标签" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "更新失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 删除标签（需管理口令） */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const { id } = await params;
    const { error } = await getDb().from("profile_tags").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ success: false, error: "未找到该标签" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "删除失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
