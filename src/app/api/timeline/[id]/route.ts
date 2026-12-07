import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { isAllowedMediaUrl } from "@/lib/media-url";
import { cleanupManagedMedia } from "@/lib/stored-media";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { data, error } = await getDb()
      .from("timeline_entries")
      .select("id, category, title, content_type, content, description, file_url, file_name, link_url, entry_date, created_at, updated_at")
      .eq("id", id)
      .maybeSingle();

    if (error) throw new Error(`查询失败: ${error.message}`);
    if (!data) {
      return NextResponse.json({ success: false, error: "条目不存在" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "查询失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();
  try {
    const { id } = await params;
    const body = await request.json();
    const { category, title, content_type, content, description, file_url, file_name, link_url, entry_date } = body;

    if (file_url && !isAllowedMediaUrl(file_url)) {
      return NextResponse.json(
        { success: false, error: "媒体文件域名不在允许列表中" },
        { status: 400 }
      );
    }

    const { data: existing, error: existingError } = await getDb()
      .from("timeline_entries")
      .select("file_url")
      .eq("id", id)
      .maybeSingle();
    if (existingError) throw new Error(`查询失败: ${existingError.message}`);
    if (!existing) {
      return NextResponse.json({ success: false, error: "条目不存在" }, { status: 404 });
    }

    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (category !== undefined) updateData.category = category;
    if (title !== undefined) updateData.title = title;
    if (content_type !== undefined) updateData.content_type = content_type;
    if (content !== undefined) updateData.content = content;
    if (description !== undefined) updateData.description = description;
    if (file_url !== undefined) updateData.file_url = file_url;
    if (file_name !== undefined) updateData.file_name = file_name;
    if (link_url !== undefined) updateData.link_url = link_url;
    if (entry_date !== undefined) updateData.entry_date = entry_date;

    const { data, error } = await getDb()
      .from("timeline_entries")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (error) throw new Error(`更新失败: ${error.message}`);

    await cleanupManagedMedia(
      [existing.file_url],
      [updateData.file_url !== undefined ? updateData.file_url : existing.file_url]
    );

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "更新失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();
  try {
    const { id } = await params;
    const { data: existing, error: existingError } = await getDb()
      .from("timeline_entries")
      .select("file_url")
      .eq("id", id)
      .maybeSingle();
    if (existingError) throw new Error(`查询失败: ${existingError.message}`);
    if (!existing) {
      return NextResponse.json({ success: false, error: "条目不存在" }, { status: 404 });
    }

    const { error } = await getDb()
      .from("timeline_entries")
      .delete()
      .eq("id", id);

    if (error) throw new Error(`删除失败: ${error.message}`);

    await cleanupManagedMedia([existing.file_url]);

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "删除失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
