import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { paginationMeta, parsePagination } from "@/lib/pagination";
import { normalizeSearchQuery, searchLikePattern } from "@/lib/search-query";

export const dynamic = "force-dynamic";

interface SubjectRow {
  id: string;
  name: string;
  summary: string | null;
  sort_order: number;
  created_at: string;
}

interface NoteStatRow {
  subject_id: string;
  note_date: string;
}

/**
 * 科目列表（公开只读）
 * 附带每个科目的笔记数量与最近一条笔记日期，供作品集页的科目卡片使用。
 */
export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const pagination = parsePagination(request.nextUrl.searchParams, 9);
    const queryText = normalizeSearchQuery(request.nextUrl.searchParams.get("q"));
    let subjectsQuery = db
      .from("note_subjects")
      .select("id, name, summary, sort_order, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(pagination.from, pagination.to);
    if (queryText) {
      const pattern = searchLikePattern(queryText);
      subjectsQuery = subjectsQuery.or(`name.ilike.${pattern},summary.ilike.${pattern}`);
    }
    const { data: subjects, error, count } = await subjectsQuery;

    if (error) throw new Error(`查询失败: ${error.message}`);

    const subjectIds = ((subjects ?? []) as SubjectRow[]).map((subject) => subject.id);
    const notesQuery = subjectIds.length
      ? db
          .from("note_entries")
          .select("subject_id, note_date")
          .in("subject_id", subjectIds)
          .order("note_date", { ascending: false })
      : Promise.resolve({ data: [] as NoteStatRow[], error: null });
    const [{ data: notes, error: noteError }, { count: totalNotes, error: totalError }] =
      await Promise.all([
        notesQuery,
        db.from("note_entries").select("id", { count: "exact", head: true }),
      ]);

    if (noteError) throw new Error(`查询失败: ${noteError.message}`);
    if (totalError) throw new Error(`查询失败: ${totalError.message}`);

    const stats = new Map<string, { count: number; latest: string | null }>();
    for (const row of (notes ?? []) as NoteStatRow[]) {
      const current = stats.get(row.subject_id);
      if (!current) {
        stats.set(row.subject_id, { count: 1, latest: row.note_date });
      } else {
        current.count += 1;
      }
    }

    const result = ((subjects ?? []) as SubjectRow[]).map((subject) => {
      const stat = stats.get(subject.id);
      return {
        ...subject,
        noteCount: stat?.count ?? 0,
        latestNoteAt: stat?.latest ?? null,
      };
    });

    return NextResponse.json({
      success: true,
      data: result,
      meta: {
        ...paginationMeta(pagination, count ?? 0),
        totalNotes: totalNotes ?? 0,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "查询失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 新建科目（需管理口令） */
export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json({ success: false, error: "科目名称不能为空" }, { status: 400 });
    }
    if (name.length > 120) {
      return NextResponse.json({ success: false, error: "科目名称过长" }, { status: 400 });
    }

    const summary =
      typeof body.summary === "string" && body.summary.trim().length > 0
        ? body.summary.trim()
        : null;

    const sortOrder =
      typeof body.sort_order === "number" && Number.isFinite(body.sort_order)
        ? Math.trunc(body.sort_order)
        : undefined;

    const { data, error } = await getDb()
      .from("note_subjects")
      .insert({
        name,
        summary,
        ...(sortOrder === undefined ? {} : { sort_order: sortOrder }),
      })
      .select("id, name, summary, sort_order, created_at")
      .single();

    if (error) throw new Error(`创建失败: ${error.message}`);

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "创建失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
