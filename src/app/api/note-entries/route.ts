import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { normalizeWallMedia } from "@/lib/wall-media";
import { paginationMeta, parsePagination } from "@/lib/pagination";

export const dynamic = "force-dynamic";

const FIELDS = "id, subject_id, title, content, media, note_date, created_at, updated_at";

/** 笔记列表（公开只读）：按科目过滤，最新在前 */
export async function GET(request: NextRequest) {
  try {
    const subjectId = request.nextUrl.searchParams.get("subject_id");
    if (!subjectId) {
      return NextResponse.json({ success: false, error: "缺少 subject_id" }, { status: 400 });
    }
    const pagination = parsePagination(request.nextUrl.searchParams);

    const { data, error, count } = await getDb()
      .from("note_entries")
      .select(FIELDS, { count: "exact" })
      .eq("subject_id", subjectId)
      .order("note_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(pagination.from, pagination.to);

    if (error) throw new Error(`查询失败: ${error.message}`);

    const [{ data: latest }, { data: earliest }] = await Promise.all([
      getDb()
        .from("note_entries")
        .select("note_date")
        .eq("subject_id", subjectId)
        .order("note_date", { ascending: false })
        .limit(1)
        .maybeSingle(),
      getDb()
        .from("note_entries")
        .select("note_date")
        .eq("subject_id", subjectId)
        .order("note_date", { ascending: true })
        .limit(1)
        .maybeSingle(),
    ]);

    return NextResponse.json({
      success: true,
      data: data ?? [],
      meta: {
        ...paginationMeta(pagination, count ?? 0),
        latestNoteAt: latest?.note_date ?? null,
        earliestNoteAt: earliest?.note_date ?? null,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "查询失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 发布笔记（需管理口令） */
export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const body = (await request.json()) as Record<string, unknown>;

    const subjectId = typeof body.subject_id === "string" ? body.subject_id.trim() : "";
    if (!subjectId) {
      return NextResponse.json({ success: false, error: "请先选择科目" }, { status: 400 });
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      return NextResponse.json({ success: false, error: "笔记标题不能为空" }, { status: 400 });
    }

    const content =
      typeof body.content === "string" && body.content.trim().length > 0
        ? body.content
        : null;

    const media = normalizeWallMedia(body.media);

    const record: Record<string, unknown> = {
      subject_id: subjectId,
      title: title.slice(0, 200),
      content,
      media,
    };

    if (typeof body.note_date === "string" && body.note_date.trim().length > 0) {
      const parsed = new Date(body.note_date);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json({ success: false, error: "日期格式非法" }, { status: 400 });
      }
      record.note_date = parsed.toISOString();
    }

    const { data, error } = await getDb()
      .from("note_entries")
      .insert(record)
      .select(FIELDS)
      .single();

    if (error) {
      if (error.code === "23503") {
        return NextResponse.json({ success: false, error: "所选科目不存在" }, { status: 400 });
      }
      throw new Error(`发布失败: ${error.message}`);
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "发布失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
