import { NextRequest, NextResponse } from 'next/server';
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from '@/lib/admin-auth';
import { normalizeCredentialDate } from '@/lib/credential-date';

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');

    let query = getDb()
      .from('credentials')
      .select('*')
      .order('created_at', { ascending: true });

    if (type && (type === 'award' || type === 'certificate')) {
      query = query.eq('type', type);
    }

    const { data, error } = await query;
    if (error) throw new Error(`查询失败: ${error.message}`);

    return NextResponse.json(
      { success: true, data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : '查询失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorizedResponse();
  try {
    const body = await request.json();
    const { type, title, description, file_url, file_name, credential_date } = body;

    if (!type || !title) {
      return NextResponse.json(
        { success: false, error: 'type 和 title 为必填字段' },
        { status: 400 }
      );
    }

    if (!['award', 'certificate'].includes(type)) {
      return NextResponse.json(
        { success: false, error: 'type 必须为 award 或 certificate' },
        { status: 400 }
      );
    }

    const normalizedDate = normalizeCredentialDate(credential_date);
    if (!normalizedDate.ok) {
      return NextResponse.json(
        { success: false, error: normalizedDate.error },
        { status: 400 }
      );
    }

    const { data, error } = await getDb()
      .from('credentials')
      .insert({
        type,
        title,
        description,
        file_url,
        file_name,
        credential_date: normalizedDate.value,
      })
      .select()
      .single();

    if (error) throw new Error(`插入失败: ${error.message}`);

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : '创建失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
