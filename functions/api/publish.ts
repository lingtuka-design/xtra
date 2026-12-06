import { Env, PostRecord } from '../types';
import { facebookPoster } from '../services/facebookPoster';
import { whatsappPoster } from '../services/whatsappPoster';
import { telegramPoster } from '../services/telegramPoster';
import { twitterPoster } from '../services/twitterPoster';
import { instagramPoster } from '../services/instagramPoster';
import { applyDestinationHashtag } from '../services/hashtagHelper';
import { reorderQueue } from '../services/queueService';

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;

  try {
    const body = (await request.json()) as any;

    // Handle queue reordering if dispatched to /api/publish
    if (body.action === 'swap_queue_order' || body.action === 'reorder_queue') {
      const res = await reorderQueue(env.DB, {
        id: body.id,
        direction: body.direction,
        postAId: body.postAId,
        postBId: body.postBId,
      });
      return Response.json(res);
    }

    if (!body.id) {
      return Response.json({ success: false, error: 'Post ID is required' }, { status: 400 });
    }

    if (!env.FB_PAGE_ID || !env.FB_PAGE_ACCESS_TOKEN) {
      return Response.json({
        success: false,
        error: 'Facebook Page credentials not set. Please configure FB_PAGE_ID and FB_PAGE_ACCESS_TOKEN.',
      }, { status: 400 });
    }

    // Fetch the post from D1
    const post = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(body.id).first<PostRecord>();

    if (!post) {
      return Response.json({ success: false, error: 'Post not found' }, { status: 404 });
    }

    if (post.facebook_status === 'published') {
      return Response.json({ success: false, error: 'Post is already published' }, { status: 400 });
    }

    if (post.facebook_status === 'publishing') {
      return Response.json({ success: false, error: 'Post is currently being published' }, { status: 409 });
    }

    // Atomic claim lock: ensures rapid double-clicks or collisions with the drip queue are rejected
    const claimRes = await env.DB.prepare(
      "UPDATE posts SET facebook_status = 'publishing', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND facebook_status NOT IN ('publishing', 'published')"
    ).bind(post.id).run();

    if (!claimRes.success || (claimRes.meta?.changes !== undefined && claimRes.meta.changes === 0)) {
      return Response.json({ success: false, error: 'Post is already being processed by another worker' }, { status: 409 });
    }

    // Determine whether this was a scheduled queue item or a direct publish
    const publishSource = post.facebook_status === 'queued' ? 'queue' : 'direct';
    const publishToMainFb = (body as any).publish_main_fb === true;

    // Call Meta Graph API (skip auto-hashtags in QUAD mode)
    const fbResult = await facebookPoster.postNews(
      publishToMainFb ? post.mizo_translation : applyDestinationHashtag(post.mizo_translation, 'fb_xtra', post.original_text || post.tweet_url),
      post.primary_image_url,
      env.FB_PAGE_ID,
      env.FB_PAGE_ACCESS_TOKEN
    );

    if (!fbResult.success) {
      // Record error in DB
      await env.DB.prepare(
        "UPDATE posts SET facebook_status = 'failed', error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
      ).bind(fbResult.error || 'Failed to post', post.id).run();

      return Response.json({
        success: false,
        error: fbResult.error,
      }, { status: 500 });
    }

    // Update DB with published status & Facebook post ID
    await env.DB.prepare(
      "UPDATE posts SET facebook_status = 'published', publish_source = ?, facebook_post_id = ?, error_message = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    ).bind(publishSource, fbResult.postId, post.id).run();

    // Simultaneously publish to WhatsApp Channel unless skip_whatsapp is true
    let waNotice = '';
    if (!body.skip_whatsapp) {
      try {
        const waRes = await whatsappPoster.postNews(
          publishToMainFb ? post.mizo_translation : applyDestinationHashtag(post.mizo_translation, 'wa', post.original_text || post.tweet_url),
          post.primary_image_url,
          env.WHATSAPP_API_TOKEN,
          env.WHATSAPP_CHANNEL_ID,
          env.WHATSAPP_API_URL
        );
        if (waRes.success) {
          waNotice = ' & WhatsApp Channel';
        } else {
          console.warn('WhatsApp broadcast failed:', waRes.error);
        }
      } catch (waErr: any) {
        console.warn('WhatsApp broadcast error:', waErr.message);
      }
    }

    // Simultaneously publish to Telegram Channel unless skip_telegram is true
    let tgNotice = '';
    if (!body.skip_telegram) {
      try {
        const tgRes = await telegramPoster.postNews(
          publishToMainFb ? post.mizo_translation : applyDestinationHashtag(post.mizo_translation, 'tg', post.original_text || post.tweet_url),
          post.primary_image_url,
          env.TELEGRAM_BOT_TOKEN,
          env.TELEGRAM_CHANNEL_ID
        );
        if (tgRes.success) {
          tgNotice = ' & Telegram';
        } else {
          console.warn('Telegram broadcast failed:', tgRes.error);
        }
      } catch (tgErr: any) {
        console.warn('Telegram broadcast error:', tgErr.message);
      }
    }

    // Publish to Inkhel.com Main FB Page if requested (QUAD mode)
    let mainFbNotice = '';
    if (publishToMainFb) {
      if (env.MAIN_FB_PAGE_ID && env.MAIN_FB_PAGE_ACCESS_TOKEN) {
        try {
          const mainFbResult = await facebookPoster.postNews(
            post.mizo_translation,
            post.primary_image_url,
            env.MAIN_FB_PAGE_ID,
            env.MAIN_FB_PAGE_ACCESS_TOKEN
          );
          if (mainFbResult.success) {
            mainFbNotice = ' & Inkhel.com FB';
          } else {
            console.warn('Main FB Page publish failed:', mainFbResult.error);
          }
        } catch (mainFbErr: any) {
          console.warn('Main FB Page publish error:', mainFbErr.message);
        }
      } else {
        console.warn('MAIN_FB_PAGE_ID or MAIN_FB_PAGE_ACCESS_TOKEN not configured');
      }
    }

    // Publish to X (Twitter) if requested (Q2 / QUAD mode)
    let xNotice = '';
    if ((body as any).publish_twitter === true) {
      try {
        const xRes = await twitterPoster.postTweet(
          post.mizo_translation,
          post.primary_image_url,
          env
        );
        if (xRes.success) {
          xNotice = ' & X (Twitter)';
        } else {
          console.warn('X (Twitter) publish skipped/failed:', xRes.error);
        }
      } catch (xErr: any) {
        console.warn('X (Twitter) publish error:', xErr.message);
      }
    }

    // Publish to Instagram if requested (Scheduled / X/W/T/I)
    let igNotice = '';
    if ((body as any).publish_instagram === true && post.primary_image_url) {
      try {
        const igRes = await instagramPoster.postNews(
          publishToMainFb ? post.mizo_translation : applyDestinationHashtag(post.mizo_translation, 'fb_xtra', post.original_text || post.tweet_url),
          post.primary_image_url,
          env
        );
        if (igRes.success) {
          igNotice = ' & Instagram';
        } else {
          console.warn('Instagram publish skipped/failed:', igRes.error);
        }
      } catch (igErr: any) {
        console.warn('Instagram publish error:', igErr.message);
      }
    }

    return Response.json({
      success: true,
      postId: fbResult.postId,
      message: `Successfully published to Facebook Page${mainFbNotice}${waNotice}${tgNotice}${xNotice}${igNotice}!`,
    });
  } catch (err: any) {
    return Response.json(
      {
        success: false,
        error: err.message,
      },
      { status: 500 }
    );
  }
};
