// Route table for SOLTREASURY. Every handler returns a standard Response.

import { resolveAnalytics, demoAnalytics } from './lib/sources.mjs';
import { breakevenLadderSvg, concentrationSvg, solHistorySvg } from './lib/charts.mjs';
import { generateBrief } from './lib/analytics.mjs';
import { renderDesk, renderVideo, renderEmbedCard } from './lib/ui.mjs';

const SVG_HEADERS = {
  'content-type': 'image/svg+xml; charset=utf-8',
  'cache-control': 'public, max-age=120, s-maxage=120',
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'x-content-type-options': 'nosniff',
};

const HTML_HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'public, max-age=60',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
};

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'public, max-age=60',
  'access-control-allow-origin': '*',
  'x-content-type-options': 'nosniff',
};

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body, null, 2), { status, headers: { ...JSON_HEADERS, ...extra } });
}

function html(body, status = 200) {
  return new Response(body, { status, headers: HTML_HEADERS });
}

function modeFrom(url) {
  const mode = (url.searchParams.get('mode') || 'demo').toLowerCase();
  return mode === 'live' ? 'live' : 'demo';
}

export async function handleRequest(request, env = {}, ctx = {}) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, OPTIONS',
        'access-control-allow-headers': 'content-type',
      },
    });
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json({ error: 'Method not allowed' }, 405);
  }

  if (path === '/favicon.ico' || path === '/favicon.svg') {
    const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#f6f1e9"/><rect x="6" y="6" width="52" height="52" fill="none" stroke="#1c1917" stroke-width="3"/><text x="32" y="45" font-family="Georgia,serif" font-size="34" font-weight="700" text-anchor="middle" fill="#b91c1c">S</text></svg>`;
    return new Response(icon, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
  }

  if (path === '/api/health') {
    const analytics = await resolveAnalytics(modeFrom(url), env, ctx);
    return json({
      status: analytics.live?.degraded ? 'degraded' : 'ok',
      mode: analytics.mode,
      service: 'soltreasury-desk',
      version: '1.0.0',
      demo_snapshot: analytics.captured_at,
      companies: analytics.headline.companyCount,
      disclosed: analytics.headline.disclosedCount,
      undisclosed: analytics.headline.undisclosedCount,
      spot_sol: analytics.headline.spotPrice,
      slot: analytics.headline.slot,
      epoch: analytics.headline.epoch,
      live: analytics.live,
      notice: analytics.notice,
    });
  }

  if (path === '/api/analytics') {
    const analytics = await resolveAnalytics(modeFrom(url), env, ctx);
    return json(analytics);
  }

  if (path === '/api/brief') {
    const analytics = await resolveAnalytics(modeFrom(url), env, ctx);
    const brief = generateBrief(analytics);
    const wantsText = (request.headers.get('accept') || '').includes('text/markdown');
    if (wantsText) {
      return new Response(brief.markdown, {
        headers: { 'content-type': 'text/markdown; charset=utf-8', 'cache-control': 'public, max-age=60' },
      });
    }
    return json({ generated_at: analytics.captured_at, mode: analytics.mode, markdown: brief.markdown, thread: brief.thread });
  }

  if (path === '/embed/breakeven.svg') {
    const analytics = await resolveAnalytics(modeFrom(url), env, ctx);
    const spotParam = Number(url.searchParams.get('spot'));
    const spot = Number.isFinite(spotParam) && spotParam > 0 ? spotParam : analytics.headline.spotPrice;
    return new Response(breakevenLadderSvg(analytics, { spotPrice: spot }), { headers: SVG_HEADERS });
  }

  if (path === '/embed/concentration.svg') {
    const analytics = await resolveAnalytics(modeFrom(url), env, ctx);
    return new Response(concentrationSvg(analytics), { headers: SVG_HEADERS });
  }

  if (path === '/embed/history.svg') {
    const analytics = await resolveAnalytics(modeFrom(url), env, ctx);
    return new Response(solHistorySvg(analytics), { headers: SVG_HEADERS });
  }

  if (path === '/embed/card') {
    const analytics = await resolveAnalytics(modeFrom(url), env, ctx);
    return html(renderEmbedCard(analytics, { origin: url.origin }));
  }

  if (path === '/video') {
    return html(renderVideo());
  }

  if (path === '/') {
    const analytics = await resolveAnalytics(modeFrom(url), env, ctx);
    return html(renderDesk(analytics, { origin: url.origin, mode: analytics.mode }));
  }

  return html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Not found · SOLTREASURY</title><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{background:#f6f1e9;color:#1c1917;font-family:Georgia,serif;display:grid;place-items:center;min-height:100vh;margin:0}a{color:#b91c1c}</style></head><body><main><h1>404 — Off the ledger</h1><p>That page is not part of the desk. <a href="/">Return to SOLTREASURY</a>.</p></main></body></html>`, 404);
}
