import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from "@/lib/admin-auth";
import { MAX_INTRO_LENGTH } from "@/lib/profile-intro";

export const dynamic = "force-dynamic";

const SINGLETON_ID = "default";

interface ProfileIntroRow {
  id: string;
  content: string;
  updated_at: string;
}

/** 读取自我介绍（公开只读）；表中还没有内容时 data 为 null，由前台回退默认文案 */
export async function GET() {
  try {
    const { data, error } = await getDb()
      .from("profile_intro")
      .select("id, content, updated_at")
      .eq("id", SINGLETON_ID)
      .maybeSingle();

    if (error) throw new Error(`查询失败: ${error.message}`);

    return NextResponse.json({ success: true, data: (data ?? null) as ProfileIntroRow | null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "查询失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/**
 * 保存自我介绍（需管理口令）
 *
 * 单例语义：永远只 upsert id='default' 这一行，不会新增第二条。
 * content 允许清空（保存空串即前台回退默认文案），因此不做非空校验。
 */
export async function PUT(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const raw = typeof body.content === "string" ? body.content : "";

    if (raw.length > MAX_INTRO_LENGTH) {
      return NextResponse.json(
        { success: false, error: `自我介绍不能超过 ${MAX_INTRO_LENGTH} 个字符` },
        { status: 400 }
      );
    }

    // 统一换行符并去掉首尾空白，避免浏览器差异带来的空段
    const content = raw.replace(/\r\n/g, "\n").trim();

    const { data, error } = await getDb()
      .from("profile_intro")
      .upsert(
        { id: SINGLETON_ID, content, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      )
      .select("id, content, updated_at")
      .single();

    if (error) throw new Error(`保存失败: ${error.message}`);

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "保存失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
