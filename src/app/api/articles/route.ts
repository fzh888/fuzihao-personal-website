import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { isAllowedMediaUrl } from "@/lib/media-url";
import { paginationMeta, parsePagination } from "@/lib/pagination";
import { normalizeSearchQuery, searchLikePattern } from "@/lib/search-query";

/** 列表用的字段（不含正文大字段） */
const LIST_FIELDS =
  "id, title, summary, cover_url, tags, status, published_at, created_at, updated_at";

/**
 * 文章列表
 * - 默认只返回已发布文章（公开只读）
 * - 带管理口令 + `?scope=all` 时返回全部（含草稿），供管理页使用
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get("scope");
    const queryText = normalizeSearchQuery(searchParams.get("q"));
    const includeDrafts = scope === "all" && isAdminRequest(request);
    const pagination = parsePagination(searchParams, includeDrafts ? 50 : 10);

    let query = getDb()
      .from("articles")
      .select(LIST_FIELDS, { count: "exact" })
      .order("published_at", { ascending: false });

    if (!includeDrafts) {
      query = query.eq("status", "published");
    }
    if (queryText) {
      const pattern = searchLikePattern(queryText);
      query = query.or(
        `title.ilike.${pattern},summary.ilike.${pattern},tags.ilike.${pattern}`
      );
    }

    query = query.range(pagination.from, pagination.to);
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

/** 新建文章（需管理口令） */
export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();
  try {
    const body = await request.json();
    const { title, summary, content, cover_url, tags, status, published_at } = body;

    if (typeof title !== "string" || title.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "缺少必填字段: title" },
        { status: 400 }
      );
    }

    const nextStatus = status ?? "published";
    if (!["draft", "published"].includes(nextStatus)) {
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

    const { data, error } = await getDb()
      .from("articles")
      .insert({
        title: title.trim(),
        summary: summary || null,
        content: content || null,
        cover_url: cover_url || null,
        tags: tags || null,
        status: nextStatus,
        ...(published_at ? { published_at } : {}),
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
