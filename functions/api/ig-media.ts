import { Env } from '../types';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const id = (url.searchParams.get('id') || '').trim();
  if (!id) {
    return new Response('Missing id', { status: 400 });
  }

  try {
    const row = await context.env.DB.prepare(
      'SELECT mime, data FROM ig_temp_media WHERE id = ?'
    )
      .bind(id)
      .first<{ mime: string; data: string }>();

    if (!row?.data) {
      return new Response('Not found', { status: 404 });
    }

    const binaryStr = atob(row.data);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    return new Response(bytes, {
      headers: {
        'Content-Type': row.mime || 'image/jpeg',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch {
    return new Response('Failed to load media', { status: 500 });
  }
};
