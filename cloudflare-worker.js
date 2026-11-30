// Optional SimpleFIN CORS proxy — only needed if the app shows a CORS/network error
// when connecting. Free on Cloudflare Workers.
//
// Setup (about 5 minutes):
//   1. Sign up at dash.cloudflare.com → Workers & Pages → Create → "Hello World" worker.
//   2. Click "Edit code", replace everything with this file, Deploy.
//   3. Settings → Variables → add ALLOWED_ORIGIN = https://YOUR-GITHUB-USERNAME.github.io
//   4. Copy the worker URL (https://xxx.workers.dev) into the app: Settings → Proxy URL.
//
// It only forwards requests to simplefin.org hosts and only answers your own site,
// and it never stores anything.

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
    const okOrigin = allowed.length === 0 || allowed.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': okOrigin ? origin || '*' : 'null',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Content-Length',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!okOrigin) return new Response('Origin not allowed', { status: 403, headers: cors });

    const target = new URL(request.url).searchParams.get('url');
    let t;
    try { t = new URL(target); } catch { return new Response('Missing ?url=', { status: 400, headers: cors }); }
    if (t.protocol !== 'https:' || !/(^|\.)simplefin\.org$/.test(t.hostname)) {
      return new Response('Only simplefin.org is allowed', { status: 403, headers: cors });
    }

    const headers = new Headers();
    const auth = request.headers.get('Authorization');
    if (auth) headers.set('Authorization', auth);
    headers.set('Accept', request.headers.get('Accept') || '*/*');
    const upstream = await fetch(t.toString(), {
      method: request.method,
      headers,
      body: request.method === 'POST' ? '' : undefined,
      redirect: 'follow',
    });
    const out = new Headers(cors);
    out.set('Content-Type', upstream.headers.get('Content-Type') || 'text/plain');
    out.set('Cache-Control', 'no-store');
    return new Response(upstream.body, { status: upstream.status, headers: out });
  },
};
