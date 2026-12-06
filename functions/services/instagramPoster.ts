import { Env } from '../types';

const GRAPH_VERSION = 'v22.0';
const PUBLIC_ORIGIN = 'https://xtra-byd.pages.dev';

function toJpegProxyUrl(rawUrl: string): string {
  // Instagram Graph API requires a publicly accessible HTTPS JPEG image.
  // Wrap dynamic cards, PNGs, WebPs, or query-formatted image URLs through wsrv.nl -> JPEG.
  const lower = rawUrl.toLowerCase();
  const isAlreadyPlainJpg =
    (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) &&
    !lower.includes('image.thum.io') &&
    !lower.includes('/api/live/card');
  if (isAlreadyPlainJpg) return rawUrl;
  return `https://wsrv.nl/?url=${encodeURIComponent(rawUrl)}&output=jpg&q=92`;
}

export class InstagramPoster {
  private async resolvePublicJpegUrl(photoUrl: string, env: Env): Promise<string> {
    if (photoUrl.startsWith('data:image/')) {
      const commaIdx = photoUrl.indexOf(',');
      if (commaIdx === -1) throw new Error('Invalid base64 image data');
      const mimeMatch = photoUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
      const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const base64Data = photoUrl.slice(commaIdx + 1);
      const id = crypto.randomUUID();

      await env.DB.prepare(
        'CREATE TABLE IF NOT EXISTS ig_temp_media (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)'
      ).run();

      // Best-effort cleanup of temp media older than 24 hours
      await env.DB.prepare(
        "DELETE FROM ig_temp_media WHERE created_at < datetime('now', '-1 day')"
      )
        .run()
        .catch(() => {});

      await env.DB.prepare(
        'INSERT INTO ig_temp_media (id, mime, data) VALUES (?, ?, ?)'
      )
        .bind(id, mime, base64Data)
        .run();

      const servedUrl = `${PUBLIC_ORIGIN}/api/ig-media?id=${encodeURIComponent(id)}`;
      return mime === 'image/jpeg'
        ? servedUrl
        : `https://wsrv.nl/?url=${encodeURIComponent(servedUrl)}&output=jpg&q=92`;
    }

    if (photoUrl.startsWith('http://') || photoUrl.startsWith('https://')) {
      return toJpegProxyUrl(photoUrl);
    }

    throw new Error('Unsupported photo URL for Instagram');
  }

  public async postNews(
    caption: string,
    photoUrl: string | undefined,
    env: Env
  ): Promise<{ success: boolean; postId?: string; error?: string }> {
    const igUserId = (env.IG_USER_ID || '').trim();
    const accessToken = (env.IG_ACCESS_TOKEN || '').trim();

    if (!igUserId || !accessToken) {
      return {
        success: false,
        error: 'Instagram credentials (IG_USER_ID / IG_ACCESS_TOKEN) not configured',
      };
    }

    if (!photoUrl || !photoUrl.trim()) {
      return {
        success: false,
        error: 'Instagram requires an image URL (text-only posts are not supported)',
      };
    }

    try {
      const imageUrl = await this.resolvePublicJpegUrl(photoUrl.trim(), env);
      const cleanCaption = (caption || '').trim().slice(0, 2200);

      // Step 1: Create media container
      const createBody = new URLSearchParams();
      createBody.set('image_url', imageUrl);
      if (cleanCaption) createBody.set('caption', cleanCaption);
      createBody.set('access_token', accessToken);

      const createRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${igUserId}/media`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: createBody.toString(),
        }
      );
      const createData = (await createRes.json()) as any;

      if (!createRes.ok || !createData?.id) {
        const errMsg = createData?.error?.message || `HTTP ${createRes.status}`;
        console.error('[Instagram Poster] Media container error:', errMsg);
        return { success: false, error: `Instagram container error: ${errMsg}` };
      }

      const creationId = String(createData.id);

      // Step 2: Publish container (with brief retry if Instagram is still processing the JPEG)
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, 2000));
        }

        const pubBody = new URLSearchParams();
        pubBody.set('creation_id', creationId);
        pubBody.set('access_token', accessToken);

        const pubRes = await fetch(
          `https://graph.facebook.com/${GRAPH_VERSION}/${igUserId}/media_publish`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: pubBody.toString(),
          }
        );
        const pubData = (await pubRes.json()) as any;

        if (pubRes.ok && pubData?.id) {
          return { success: true, postId: String(pubData.id) };
        }

        const errCode = pubData?.error?.code;
        const errSubcode = pubData?.error?.error_subcode;
        const isNotReady = errCode === 9007 || errSubcode === 2207027;
        if (!isNotReady || attempt === 2) {
          const errMsg = pubData?.error?.message || `HTTP ${pubRes.status}`;
          console.error('[Instagram Poster] Publish error:', errMsg);
          return { success: false, error: `Instagram publish error: ${errMsg}` };
        }
      }

      return { success: false, error: 'Instagram publish timed out' };
    } catch (err: any) {
      console.error('[Instagram Poster] Exception:', err.message);
      return { success: false, error: err.message };
    }
  }
}

export const instagramPoster = new InstagramPoster();
