import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { normalizeWallMedia } from "@/lib/wall-media";
import { paginationMeta, parsePagination } from "@/lib/pagination";

/** 把前端传入的时间字符串规整为 ISO，非法值返回 null（回退数据库默认值） */
function normalizeTimestamp(input: unknown): string | null {
  if (typeof input !== "string" || !input.trim()) return null;
  const time = Date.parse(input);
  if (Number.isNaN(time)) return null;
  return new Date(time).toISOString();
}

/** 吐槽墙列表（公开只读，按时间倒序） */
export async function GET(request: NextRequest) {
  try {
    const pagination = parsePagination(request.nextUrl.searchParams, 24);
    const { data, error, count } = await getDb()
      .from("wall_posts")
      .select("id, content, tag, media, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(pagination.from, pagination.to);

    if (error) throw new Error(`查询失败: ${error.message}`);

    return NextResponse.json({
      success: true,
      data: data ?? [],
      meta: paginationMeta(pagination, count ?? 0),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "查询失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 新增一条吐槽（需管理口令） */
export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const body = await request.json();
    const content = typeof body.content === "string" ? body.content.trim() : "";

    if (!content) {
      return NextResponse.json(
        { success: false, error: "缺少必填字段: content" },
        { status: 400 }
      );
    }

    const tag = typeof body.tag === "string" && body.tag.trim() ? body.tag.trim() : null;
    const media = normalizeWallMedia(body.media);
    const createdAt = normalizeTimestamp(body.created_at);

    const { data, error } = await getDb()
      .from("wall_posts")
      .insert({
        content,
        tag,
        media,
        ...(createdAt ? { created_at: createdAt } : {}),
      })
      .select()
      .single();

    if (error) throw new Error(`插入失败: ${error.message}`);

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "创建失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
