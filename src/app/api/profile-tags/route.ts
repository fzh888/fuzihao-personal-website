import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

interface ProfileTagRow {
  id: string;
  label: string;
  sort_order: number;
  created_at: string;
}

const MAX_LABEL_LENGTH = 60;

/** 标签列表（公开只读）：关于我页 STRENGTHS 区块使用 */
export async function GET() {
  try {
    const { data, error } = await getDb()
      .from("profile_tags")
      .select("id, label, sort_order, created_at")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) throw new Error(`查询失败: ${error.message}`);

    return NextResponse.json({ success: true, data: (data ?? []) as ProfileTagRow[] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "查询失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 新建标签（需管理口令） */
export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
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

    const db = getDb();

    // 重复标签直接拒绝，避免同一个标签出现多次
    const { data: existing, error: existError } = await db
      .from("profile_tags")
      .select("id")
      .eq("label", label)
      .limit(1);

    if (existError) throw new Error(`查询失败: ${existError.message}`);
    if (existing && existing.length > 0) {
      return NextResponse.json({ success: false, error: "该标签已存在" }, { status: 409 });
    }

    // 追加到末尾：取当前最大 sort_order + 1
    const { data: last, error: lastError } = await db
      .from("profile_tags")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1);

    if (lastError) throw new Error(`查询失败: ${lastError.message}`);
    const nextOrder = last && last.length > 0 ? Number(last[0].sort_order) + 1 : 1;

    const { data, error } = await db
      .from("profile_tags")
      .insert({ label, sort_order: nextOrder })
      .select("id, label, sort_order, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ success: false, error: "该标签已存在" }, { status: 409 });
      }
      throw new Error(`插入失败: ${error.message}`);
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "创建失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/** 批量重排（需管理口令）：按传入的 id 顺序写回 sort_order */
export async function PATCH(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const ids = Array.isArray(body.ids) ? body.ids : [];

    if (ids.length === 0 || ids.some((id) => typeof id !== "string" || !id)) {
      return NextResponse.json({ success: false, error: "ids 必须是非空字符串数组" }, { status: 400 });
    }
    if (new Set(ids).size !== ids.length) {
      return NextResponse.json({ success: false, error: "ids 不能包含重复项" }, { status: 400 });
    }

    const db = getDb();
    const { error } = await db.rpc("reorder_profile_tags", {
      p_ids: ids as string[],
    });
    if (error) {
      if (error.code === "22023") {
        return NextResponse.json(
          { success: false, error: "排序列表必须完整包含所有标签" },
          { status: 400 }
        );
      }
      throw new Error(`排序更新失败: ${error.message}`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "排序失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
