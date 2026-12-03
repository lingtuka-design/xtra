export interface WhatsAppPostResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export class WhatsAppPoster {
  /**
   * Post news caption and optional photo to a WhatsApp Channel (Newsletter)
   */
  public async postNews(
    caption: string,
    imageUrl: string | undefined | null,
    apiToken?: string,
    channelId?: string,
    apiUrl?: string
  ): Promise<WhatsAppPostResult> {
    const baseUrl = (apiUrl?.trim() || 'https://xtra-whatsapp-bot.onrender.com').replace(/\/$/, '');
    const token = apiToken?.trim() || 'xtra_secret_2026';
    const targetChannel = channelId?.trim() || '120363179785749330@newsletter';

    // Map known channel invite code to official numeric JID to prevent resolution failures
    let to = targetChannel.trim();
    if (to.includes('0029Va9TAJnKbYMRVbHZbQ1A') || to === '0029Va9TAJnKbYMRVbHZbQ1A') {
      to = '120363179785749330@newsletter';
    }

    let finalImageUrl = imageUrl || undefined;

    // If imageUrl is a dynamic screenshot card (e.g. image.thum.io), pre-fetch and verify
    // the rendered PNG bytes in Cloudflare Worker and pass as Base64 data URI to Render.
    // This prevents Render shared-IP rate limits or slow screenshot drops on WhatsApp Channel!
    if (finalImageUrl && (finalImageUrl.includes('image.thum.io') || finalImageUrl.includes('microlink.io') || finalImageUrl.includes('/api/live/card'))) {
      try {
        let imgRes = await fetch(finalImageUrl);
        if (imgRes.ok && (imgRes.headers.get('content-type') || '').startsWith('image/')) {
          let buf = await imgRes.arrayBuffer();
          let attempts = 0;
          while (buf.byteLength < 25000 && attempts < 4) {
            attempts++;
            await new Promise((r) => setTimeout(r, 2000));
            try {
              const nextRes = await fetch(finalImageUrl);
              if (nextRes.ok && (nextRes.headers.get('content-type') || '').startsWith('image/')) {
                const nextBuf = await nextRes.arrayBuffer();
                if (nextBuf.byteLength > buf.byteLength) {
                  buf = nextBuf;
                }
                if (buf.byteLength >= 25000) break;
              }
            } catch {}
          }
          if (buf.byteLength >= 15000) {
            const bytes = new Uint8Array(buf);
            let binary = '';
            const chunkSize = 0x8000;
            for (let i = 0; i < bytes.length; i += chunkSize) {
              binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
            }
            finalImageUrl = `data:image/png;base64,${btoa(binary)}`;
            console.log(`[WhatsApp Poster] Verified & encoded dynamic graphic (${buf.byteLength} bytes) for WhatsApp.`);
          }
        }
      } catch (preErr: any) {
        console.warn('[WhatsApp Poster] Dynamic graphic pre-fetch warning:', preErr.message);
      }
    }

    const endpoint = `${baseUrl}/send`;
    let lastError: any = null;

    // Retry loop (2 attempts) to handle Render cold-start wakeups smoothly
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({
            to,
            caption,
            imageUrl: finalImageUrl,
            media: finalImageUrl,
          }),
        });

        const data = (await res.json()) as any;
        if (!res.ok || data.success === false) {
          throw new Error(data.message || data.error || `HTTP ${res.status}`);
        }

        return {
          success: true,
          messageId: data.messageId || data.message?.id || data.id,
        };
      } catch (err: any) {
        lastError = err;
        console.warn(`[WhatsApp Poster] Attempt ${attempt} failed: ${err.message}`);
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    }

    console.error('WhatsApp Poster with image attempts failed:', lastError?.message);

    // CRITICAL FALLBACK: If sending with imageUrl failed, fallback to sending text-only so the WhatsApp Channel NEVER drops posts!
    if (imageUrl) {
      console.warn('[WhatsApp Poster] Falling back to text-only send for WhatsApp Channel...');
      try {
        const textRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({
            to,
            caption,
          }),
        });

        const textData = (await textRes.json()) as any;
        if (textRes.ok && textData.success !== false) {
          console.log('[WhatsApp Poster] Text-only fallback delivered successfully!');
          return {
            success: true,
            messageId: textData.messageId || textData.message?.id || textData.id,
          };
        }
      } catch (textErr: any) {
        console.error('[WhatsApp Poster] Text-only fallback error:', textErr.message);
      }
    }

    return {
      success: false,
      error: lastError?.message || 'Unknown error',
    };
  }
}

export const whatsappPoster = new WhatsAppPoster();
