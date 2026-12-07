import { NextRequest, NextResponse } from 'next/server';
import { getDb } from "@/lib/supabase";
import { isAdminRequest, unauthorizedResponse } from '@/lib/admin-auth';
import { normalizeCredentialDate } from '@/lib/credential-date';
import { cleanupManagedMedia } from '@/lib/stored-media';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdminRequest(request)) return unauthorizedResponse();

  try {
    const { id } = await params;
    const { data, error } = await getDb()
      .from('credentials')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: '未找到' }, { status: 404 });
    }

    return NextResponse.json(
      { success: true, data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : '查询失败';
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
    const { type, title, description, file_url, file_name, credential_date } = body;

    const updateData: Record<string, unknown> = {};
    if (type !== undefined) updateData.type = type;
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (file_url !== undefined) updateData.file_url = file_url;
    if (file_name !== undefined) updateData.file_name = file_name;
    if (credential_date !== undefined) {
      const normalizedDate = normalizeCredentialDate(credential_date);
      if (!normalizedDate.ok) {
        return NextResponse.json(
          { success: false, error: normalizedDate.error },
          { status: 400 }
        );
      }
      updateData.credential_date = normalizedDate.value;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: '没有要更新的字段' },
        { status: 400 }
      );
    }

    const { data: existing, error: existingError } = await getDb()
      .from('credentials')
      .select('file_url')
      .eq('id', id)
      .maybeSingle();
    if (existingError) throw new Error(`查询失败: ${existingError.message}`);
    if (!existing) {
      return NextResponse.json({ success: false, error: '未找到' }, { status: 404 });
    }

    const { data, error } = await getDb()
      .from('credentials')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: '未找到' }, { status: 404 });
    }

    await cleanupManagedMedia(
      [existing.file_url],
      [updateData.file_url !== undefined ? updateData.file_url : existing.file_url]
    );

    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : '更新失败';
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
      .from('credentials')
      .select('file_url')
      .eq('id', id)
      .maybeSingle();
    if (existingError) throw new Error(`查询失败: ${existingError.message}`);
    if (!existing) {
      return NextResponse.json({ success: false, error: '未找到' }, { status: 404 });
    }

    const { error } = await getDb()
      .from('credentials')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json({ success: false, error: '未找到' }, { status: 404 });
    }

    await cleanupManagedMedia([existing.file_url]);

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : '删除失败';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
