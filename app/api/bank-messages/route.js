import { NextResponse } from 'next/server';
import { getSupabase } from '@/lib/supabase';
import { isAuthorized } from '@/lib/auth';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug');
    const supabase = getSupabase();

    if (slug) {
      const { data, error } = await supabase
        .from('bank_messages')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ item: data || null });
    }

    if (!(await isAuthorized())) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('bank_messages')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ items: data || [] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    if (!(await isAuthorized())) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const supabase = getSupabase();
    const body = await request.json();
    const payload = {
      slug: String(body.slug || '').trim(),
      title: String(body.title || '').trim(),
      custom_message: String(body.custom_message || '').trim(),
      hero_image: String(body.hero_image || ''),
      hero_style: String(body.hero_style || 'banner'),
      bank_id: String(body.bank_id || 'bbva'),
      custom_bank_name: String(body.custom_bank_name || '').trim(),
      beneficiary_name: String(body.beneficiary_name || '').trim(),
      clabe: String(body.clabe || '').replace(/\D/g, ''),
      extra_fields: Array.isArray(body.extra_fields) ? body.extra_fields : [],
      updated_at: new Date().toISOString(),
    };

    const query = body.id
      ? supabase.from('bank_messages').update(payload).eq('id', body.id).select().single()
      : supabase.from('bank_messages').insert(payload).select().single();

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, item: data });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    if (!(await isAuthorized())) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'ID requerido' }, { status: 400 });

    const supabase = getSupabase();
    const { error } = await supabase.from('bank_messages').delete().eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}