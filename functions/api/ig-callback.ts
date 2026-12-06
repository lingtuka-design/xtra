import { Env } from '../types';

const DEFAULT_IG_APP_ID = '40445378138411149';
const REDIRECT_URI = 'https://xtra-byd.pages.dev/api/ig-callback';
const OAUTH_URL = `https://www.instagram.com/oauth/authorize?force_reauth=true&client_id=${DEFAULT_IG_APP_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&response_type=code&scope=${encodeURIComponent('instagram_business_basic,instagram_business_manage_messages,instagram_business_manage_comments,instagram_business_content_publish,instagram_business_manage_insights')}`;

function renderHtml(title: string, body: string): Response {
  return new Response(
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 32px 16px; display: flex; justify-content: center; }
    .card { width: 100%; max-width: 520px; background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 24px; box-shadow: 0 12px 30px rgba(0,0,0,0.35); }
    h1 { font-size: 20px; margin: 0 0 12px 0; }
    p { font-size: 14px; color: #cbd5e1; line-height: 1.5; }
    label { display: block; font-size: 13px; font-weight: 600; margin: 16px 0 6px; color: #e2e8f0; }
    input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 8px; border: 1px solid #475569; background: #0f172a; color: #fff; font-size: 14px; }
    button, a.btn { display: inline-block; margin-top: 16px; padding: 10px 18px; border-radius: 8px; border: none; background: #2563eb; color: #fff; font-weight: 600; font-size: 14px; cursor: pointer; text-decoration: none; }
    button:hover, a.btn:hover { background: #1d4ed8; }
    .ok { background: #064e3b; border: 1px solid #059669; padding: 12px; border-radius: 8px; margin-top: 12px; }
    .err { background: #7f1d1d; border: 1px solid #dc2626; padding: 12px; border-radius: 8px; margin-top: 12px; word-break: break-word; }
    code { background: #0f172a; padding: 2px 6px; border-radius: 4px; font-size: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    ${body}
  </div>
</body>
</html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

async function exchangeCodeForToken(env: Env, code: string, appSecret: string) {
  const clientId = env.IG_APP_ID || DEFAULT_IG_APP_ID;
  const cleanCode = code.replace(/#_$/, '').trim();

  // 1. Exchange code for short-lived token
  const form = new URLSearchParams();
  form.set('client_id', clientId);
  form.set('client_secret', appSecret.trim());
  form.set('grant_type', 'authorization_code');
  form.set('redirect_uri', REDIRECT_URI);
  form.set('code', cleanCode);

  const shortRes = await fetch('https://api.instagram.com/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  const shortData = (await shortRes.json()) as any;
  if (!shortRes.ok || !shortData?.access_token) {
    throw new Error(`Short-lived token error: ${JSON.stringify(shortData)}`);
  }

  let finalToken = shortData.access_token as string;
  let expiresIn = 3600;
  let userId = shortData.user_id ? String(shortData.user_id) : '';
  let username = 'inkhelxtra';
  let accountType = 'PROFESSIONAL';

  // 2. Exchange for 60-day long-lived token
  const longUrl = `https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(appSecret.trim())}&access_token=${encodeURIComponent(finalToken)}`;
  const longRes = await fetch(longUrl);
  const longData = (await longRes.json()) as any;
  if (longRes.ok && longData?.access_token) {
    finalToken = longData.access_token;
    expiresIn = Number(longData.expires_in) || 5184000;
  }

  // 3. Fetch IG user profile (user_id & username), falling back to shortData.user_id
  try {
    const meRes = await fetch(
      `https://graph.instagram.com/v22.0/me?fields=id,user_id,username,account_type&access_token=${encodeURIComponent(finalToken)}`
    );
    const meData = (await meRes.json()) as any;
    if (meRes.ok && (meData?.user_id || meData?.id)) {
      userId = String(meData.user_id || meData.id);
      if (meData.username) username = String(meData.username);
      if (meData.account_type) accountType = String(meData.account_type);
    }
  } catch {}

  if (!userId) {
    throw new Error('Could not determine Instagram user_id from OAuth response.');
  }

  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
  const payload = {
    user_id: userId,
    username,
    account_type: accountType,
    access_token: finalToken,
    expires_at: expiresAt,
    updated_at: new Date().toISOString(),
  };

  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)'
  ).run();

  await env.DB.prepare(
    `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
  )
    .bind('ig_auth', JSON.stringify(payload))
    .run();

  return payload;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const error = url.searchParams.get('error');
  const errorDesc = url.searchParams.get('error_description') || url.searchParams.get('error_reason');
  const code = url.searchParams.get('code');

  if (error) {
    return renderHtml(
      'Instagram Login Error',
      `<div class="err"><strong>${error}</strong><br/>${errorDesc || ''}</div>
       <a class="btn" href="${OAUTH_URL}">Try Again</a>`
    );
  }

  if (!code) {
    return renderHtml(
      'Connect Instagram to Xtra Dev',
      `<p>Click below to authorize <code>@inkhelxtra</code> via Instagram Business Login.</p>
       <a class="btn" href="${OAUTH_URL}">Connect Instagram (@inkhelxtra)</a>`
    );
  }

  if (context.env.IG_APP_SECRET) {
    try {
      const saved = await exchangeCodeForToken(context.env, code, context.env.IG_APP_SECRET);
      return renderHtml(
        'Instagram Connected!',
        `<div class="ok">
          <strong>@${saved.username}</strong> (ID: <code>${saved.user_id}</code>, ${saved.account_type}) connected & saved to Xtra DB!<br/>
          Token valid until: <code>${saved.expires_at}</code>
        </div>`
      );
    } catch (e: any) {
      return renderHtml(
        'Token Exchange Failed',
        `<div class="err">${e.message}</div>
         <a class="btn" href="${OAUTH_URL}">Try Again</a>`
      );
    }
  }

  return renderHtml(
    'Finish Instagram Connection',
    `<p>Authorization code received! Paste your <strong>Instagram App Secret</strong> (from Meta Developer Portal &rarr; Instagram &rarr; API setup &rarr; <em>Show</em>) to save the 60-day token directly into Xtra DB.</p>
     <form method="POST" action="/api/ig-callback">
       <input type="hidden" name="code" value="${code.replace(/"/g, '&quot;')}" />
       <label for="app_secret">Instagram App Secret</label>
       <input id="app_secret" name="app_secret" type="password" required placeholder="Paste Instagram app secret..." />
       <button type="submit">Save Instagram Token</button>
     </form>`
  );
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const formData = await context.request.formData();
    const code = String(formData.get('code') || '');
    const appSecret = String(formData.get('app_secret') || '') || context.env.IG_APP_SECRET || '';

    if (!code || !appSecret) {
      return renderHtml(
        'Missing Fields',
        `<div class="err">Code or Instagram App Secret is missing.</div>
         <a class="btn" href="${OAUTH_URL}">Start Over</a>`
      );
    }

    const saved = await exchangeCodeForToken(context.env, code, appSecret);
    return renderHtml(
      'Instagram Connected!',
      `<div class="ok">
        <strong>@${saved.username}</strong> (ID: <code>${saved.user_id}</code>, ${saved.account_type}) connected & saved to Xtra DB!<br/>
        Token valid until: <code>${saved.expires_at}</code>
      </div>`
    );
  } catch (e: any) {
    return renderHtml(
      'Token Exchange Failed',
      `<div class="err">${e.message}</div>
       <a class="btn" href="${OAUTH_URL}">Try Again</a>`
    );
  }
};
