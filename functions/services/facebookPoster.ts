/**
 * Meta Graph API Facebook Page Auto-Poster
 * Posts native HD photo + Mizo caption directly to Facebook Page.
 * Strictly avoids external links in captions to maximize Facebook organic reach.
 */
export class FacebookPoster {
  private readonly GRAPH_API_VERSION = 'v21.0';

  private async postFormWithRetry(
    url: string,
    buildBody: () => FormData
  ): Promise<{ ok: boolean; status: number; data: any }> {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
      const res = await fetch(url, { method: 'POST', body: buildBody() });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { error: { message: rawText.trim() || `HTTP ${res.status}` } };
      }
      if (res.status < 500 || attempt === 2) {
        return { ok: res.ok, status: res.status, data };
      }
      console.warn(`[Facebook Poster] Transient HTTP ${res.status}, retrying (${attempt + 1}/2)...`);
    }
    return { ok: false, status: 500, data: { error: { message: 'Facebook API retry exhausted' } } };
  }

  /**
   * Post a news item to Facebook Page
   * @param caption Mizo translated text (clean of external links)
   * @param photoUrl Optional HD image URL (pbs.twimg.com)
   * @param pageId Facebook Page ID
   * @param pageAccessToken Page Access Token
   */
  public async postNews(
    caption: string,
    photoUrl: string | undefined,
    pageId: string,
    pageAccessToken: string
  ): Promise<{ success: boolean; postId?: string; error?: string }> {
    const cleanId = (pageId || '').replace(/^\uFEFF/, '').trim();
    const cleanToken = (pageAccessToken || '').replace(/^\uFEFF/, '').trim();

    if (!cleanId || !cleanToken) {
      return {
        success: false,
        error: 'Facebook Page ID or Access Token is missing',
      };
    }

    try {
      // 1. If photo is present (Base64 file upload from mobile/desktop or HTTP URL)
      if (photoUrl) {
        if (photoUrl.startsWith('data:image/')) {
          // Direct Base64 image upload via multipart/form-data
          const commaIdx = photoUrl.indexOf(',');
          const mimeMatch = photoUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
          const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
          const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';

          const base64Data = photoUrl.slice(commaIdx + 1);
          const binaryStr = atob(base64Data);
          const bytes = new Uint8Array(binaryStr.length);
          for (let i = 0; i < binaryStr.length; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: mimeType });

          const uploadUrl = `https://graph.facebook.com/${this.GRAPH_API_VERSION}/${cleanId}/photos`;
          const { ok, status, data } = await this.postFormWithRetry(uploadUrl, () => {
            const formData = new FormData();
            formData.append('source', blob, `photo.${ext}`);
            if (caption && caption.trim()) {
              formData.append('caption', caption.trim());
            }
            formData.append('access_token', cleanToken);
            return formData;
          });

          if (!ok || data.error) {
            const errDetail = data.error?.message || `HTTP ${status}`;
            console.error('Facebook photo upload error:', data.error);
            return {
              success: false,
              error: `Facebook API photo error: ${errDetail}`,
            };
          }

          const postId = data.post_id || data.id;
          return {
            success: true,
            postId,
          };
        } else if (photoUrl.startsWith('http')) {
          // Dynamic screenshot / graphic (e.g. microlink.io, image.thum.io or card endpoint)
          const isDynamicGraphic = photoUrl.includes('microlink.io') || photoUrl.includes('image.thum.io') || photoUrl.includes('/api/live/card');
          // Royal Blue SVG/vector cards are typically 45KB-110KB; blank/error payloads are <15KB.
          const minSizeRequired = 25000;
          let directBlob: Blob | null = null;

          if (isDynamicGraphic) {
            try {
              let fetchTarget = photoUrl;
              let imgRes = await fetch(fetchTarget);
              if (imgRes.ok) {
                let blob = await imgRes.blob();
                let attempts = 0;
                while (blob.size < minSizeRequired && attempts < 4) {
                  attempts++;
                  await new Promise((r) => setTimeout(r, 2000));
                  // Cache-bust on retry if thum.io cached a tiny blank white frame
                  const sep = photoUrl.includes('?') ? '&' : '?';
                  fetchTarget = `${photoUrl}${sep}r=${attempts}_${Date.now()}`;
                  try {
                    imgRes = await fetch(fetchTarget);
                    if (imgRes.ok) {
                      const nextBlob = await imgRes.blob();
                      if (nextBlob.size >= minSizeRequired) {
                        blob = nextBlob;
                        break;
                      } else if (nextBlob.size > blob.size) {
                        blob = nextBlob;
                      }
                    }
                  } catch {}
                }
                if (blob.size >= 15000 && blob.type.startsWith('image/')) {
                  directBlob = blob;
                }
              }
            } catch (fetchErr: any) {
              console.warn('[Facebook Poster] Direct graphic fetch failed:', fetchErr.message);
            }
          }

          // Method A: Direct binary blob upload (highest reliability for dynamic cards)
          if (directBlob) {
            const uploadUrl = `https://graph.facebook.com/${this.GRAPH_API_VERSION}/${cleanId}/photos`;
            const { ok, data } = await this.postFormWithRetry(uploadUrl, () => {
              const formData = new FormData();
              formData.append('source', directBlob!, 'card.png');
              if (caption && caption.trim()) {
                formData.append('caption', caption.trim());
              }
              formData.append('access_token', cleanToken);
              return formData;
            });

            if (ok && !data.error) {
              const postId = data.post_id || data.id;
              return {
                success: true,
                postId,
              };
            }
            console.warn('[Facebook Poster] Direct blob upload failed, falling back to url upload:', data.error);
          }

          // Method B: Standard Remote Web Photo upload via URL (for Twitter/press photos or URL fallback)
          const photoUrlEndpoint = `https://graph.facebook.com/${this.GRAPH_API_VERSION}/${cleanId}/photos`;
          const body = new URLSearchParams();
          body.append('url', photoUrl);
          if (caption && caption.trim()) {
            body.append('caption', caption.trim());
          }
          body.append('access_token', cleanToken);

          let res = await fetch(photoUrlEndpoint, {
            method: 'POST',
            body,
          });

          let data = (await res.json()) as any;
          if (res.ok && !data.error) {
            const postId = data.post_id || data.id;
            return {
              success: true,
              postId,
            };
          }

          // Retry once on /photos before reporting error (strictly avoid degrading to text-only feed post)
          console.warn('[Facebook Poster] Photo upload via url failed, retrying once...', data.error);
          await new Promise((r) => setTimeout(r, 2000));
          res = await fetch(photoUrlEndpoint, { method: 'POST', body });
          data = (await res.json()) as any;
          if (res.ok && !data.error) {
            const postId = data.post_id || data.id;
            return {
              success: true,
              postId,
            };
          }

          const errDetail = data.error?.message || `HTTP ${res.status}`;
          console.error('[Facebook Poster] All photo upload attempts failed:', errDetail);
          return {
            success: false,
            error: `Facebook API photo error: ${errDetail}`,
          };
        }
      }

      // 2. If no photo is present, fallback to pure status update: POST /{page-id}/feed
      const feedUrl = `https://graph.facebook.com/${this.GRAPH_API_VERSION}/${cleanId}/feed`;
      const body = new URLSearchParams();
      body.append('message', caption);
      body.append('access_token', cleanToken);

      const res = await fetch(feedUrl, {
        method: 'POST',
        body,
      });

      const data = (await res.json()) as any;

      if (!res.ok || data.error) {
        const errDetail = data.error?.message || `HTTP ${res.status}`;
        console.error('Facebook text post error:', data.error);
        return {
          success: false,
          error: `Facebook API feed error: ${errDetail}`,
        };
      }

      return {
        success: true,
        postId: data.id,
      };
    } catch (err: any) {
      console.error('Unexpected Facebook posting error:', err.message);
      return {
        success: false,
        error: err.message,
      };
    }
  }
}

export const facebookPoster = new FacebookPoster();
