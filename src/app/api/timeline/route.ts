import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { isAllowedMediaUrl } from "@/lib/media-url";
import { paginationMeta, parsePagination } from "@/lib/pagination";
import { normalizeSearchQuery, searchLikePattern } from "@/lib/search-query";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const queryText = normalizeSearchQuery(searchParams.get("q"));
    const pagination = parsePagination(searchParams);

    let query = getDb()
      .from("timeline_entries")
      .select(
        "id, category, title, content_type, content, description, file_url, file_name, link_url, entry_date, created_at, updated_at",
        { count: "exact" }
      )
      .order("created_at", { ascending: false })
      .order("entry_date", { ascending: false })
      .range(pagination.from, pagination.to);

    if (category && (category === "learning" || category === "portfolio")) {
      query = query.eq("category", category);
    }
    if (queryText) {
      const pattern = searchLikePattern(queryText);
      query = query.or(
        `title.ilike.${pattern},description.ilike.${pattern},content.ilike.${pattern}`
      );
    }

    const { data, error, count } = await query;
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

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();
  try {
    const body = await request.json();
    const { category, title, content_type, content, description, file_url, file_name, link_url, entry_date } = body;

    if (!category || !title || !content_type || !entry_date) {
      return NextResponse.json(
        { success: false, error: "缺少必填字段: category, title, content_type, entry_date" },
        { status: 400 }
      );
    }

    if (!["learning", "portfolio"].includes(category)) {
      return NextResponse.json(
        { success: false, error: "category 必须为 learning 或 portfolio" },
        { status: 400 }
      );
    }

    if (!["text", "image", "video", "document", "link"].includes(content_type)) {
      return NextResponse.json(
        { success: false, error: "content_type 必须为 text, image, video, document 或 link" },
        { status: 400 }
      );
    }

    if (file_url && !isAllowedMediaUrl(file_url)) {
      return NextResponse.json(
        { success: false, error: "媒体文件域名不在允许列表中" },
        { status: 400 }
      );
    }

    const { data, error } = await getDb()
      .from("timeline_entries")
      .insert({ category, title, content_type, content, description, file_url, file_name, link_url, entry_date })
      .select()
      .single();

    if (error) throw new Error(`插入失败: ${error.message}`);

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "创建失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
