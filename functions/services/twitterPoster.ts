import { Env } from '../types';

export interface TwitterPostResult {
  success: boolean;
  tweetId?: string;
  error?: string;
}

function rfc3986Encode(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) =>
    '%' + c.charCodeAt(0).toString(16).toUpperCase()
  );
}

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacSha1Base64(keyStr: string, dataStr: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(keyStr),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(dataStr));
  const bytes = new Uint8Array(sig);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function buildOAuth1Header(
  method: string,
  url: string,
  apiKey: string,
  apiSecret: string,
  accessToken: string,
  accessTokenSecret: string
): Promise<string> {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: apiKey,
    oauth_nonce: generateNonce(),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: accessToken,
    oauth_version: '1.0',
  };

  const sortedParams = Object.keys(oauthParams)
    .sort()
    .map((k) => `${rfc3986Encode(k)}=${rfc3986Encode(oauthParams[k])}`)
    .join('&');

  const baseUrl = url.split('?')[0];
  const baseString = [
    method.toUpperCase(),
    rfc3986Encode(baseUrl),
    rfc3986Encode(sortedParams),
  ].join('&');

  const signingKey = `${rfc3986Encode(apiSecret)}&${rfc3986Encode(accessTokenSecret)}`;
  const signature = await hmacSha1Base64(signingKey, baseString);

  const headerParams: Record<string, string> = {
    ...oauthParams,
    oauth_signature: signature,
  };

  return (
    'OAuth ' +
    Object.keys(headerParams)
      .sort()
      .map((k) => `${rfc3986Encode(k)}="${rfc3986Encode(headerParams[k])}"`)
      .join(', ')
  );
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function truncateForTwitter(text: string): string {
  const trimmed = (text || '').trim();
  if (trimmed.length <= 280) return trimmed;
  const cut = trimmed.slice(0, 277);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 200 ? cut.slice(0, lastSpace) : cut).trimEnd() + '...';
}

export class TwitterPoster {
  private async uploadMedia(
    imageUrl: string,
    apiKey: string,
    apiSecret: string,
    accessToken: string,
    accessTokenSecret: string
  ): Promise<string | null> {
    let base64Data = '';

    if (imageUrl.startsWith('data:image/')) {
      const commaIdx = imageUrl.indexOf(',');
      if (commaIdx !== -1) {
        base64Data = imageUrl.slice(commaIdx + 1);
      }
    } else if (/^https?:\/\//i.test(imageUrl)) {
      const imgRes = await fetch(imageUrl);
      if (!imgRes.ok) {
        throw new Error(`Failed to fetch image for X upload (HTTP ${imgRes.status})`);
      }
      const buf = await imgRes.arrayBuffer();
      base64Data = arrayBufferToBase64(buf);
    }

    if (!base64Data) return null;

    const uploadUrl = 'https://upload.twitter.com/1.1/media/upload.json';
    const authHeader = await buildOAuth1Header(
      'POST',
      uploadUrl,
      apiKey,
      apiSecret,
      accessToken,
      accessTokenSecret
    );

    const form = new FormData();
    form.append('media_data', base64Data);

    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
      },
      body: form,
    });

    const data = (await res.json()) as any;
    if (!res.ok || !data?.media_id_string) {
      throw new Error(data?.errors?.[0]?.message || data?.error || `X media upload HTTP ${res.status}`);
    }

    return data.media_id_string;
  }

  public async postTweet(
    caption: string,
    imageUrl: string | undefined | null,
    env: Pick<Env, 'X_API_KEY' | 'X_API_SECRET' | 'X_ACCESS_TOKEN' | 'X_ACCESS_TOKEN_SECRET'>
  ): Promise<TwitterPostResult> {
    const apiKey = env.X_API_KEY?.trim();
    const apiSecret = env.X_API_SECRET?.trim();
    const accessToken = env.X_ACCESS_TOKEN?.trim();
    const accessTokenSecret = env.X_ACCESS_TOKEN_SECRET?.trim();

    if (!apiKey || !apiSecret || !accessToken || !accessTokenSecret) {
      return { success: false, error: 'X (Twitter) API credentials not configured' };
    }

    try {
      let mediaId: string | null = null;
      if (imageUrl && imageUrl.trim().length > 0) {
        mediaId = await this.uploadMedia(
          imageUrl.trim(),
          apiKey,
          apiSecret,
          accessToken,
          accessTokenSecret
        );
      }

      const tweetUrl = 'https://api.twitter.com/2/tweets';
      const authHeader = await buildOAuth1Header(
        'POST',
        tweetUrl,
        apiKey,
        apiSecret,
        accessToken,
        accessTokenSecret
      );

      const payload: Record<string, any> = {
        text: truncateForTwitter(caption),
      };
      if (mediaId) {
        payload.media = { media_ids: [mediaId] };
      }

      const res = await fetch(tweetUrl, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as any;
      if (!res.ok || !data?.data?.id) {
        return {
          success: false,
          error: data?.detail || data?.errors?.[0]?.message || `X API HTTP ${res.status}`,
        };
      }

      return { success: true, tweetId: data.data.id };
    } catch (err: any) {
      return { success: false, error: err.message || 'Unknown X API error' };
    }
  }
}

export const twitterPoster = new TwitterPoster();
