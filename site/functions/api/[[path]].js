// Pages Function: /api/memory (GET/PUT), /api/statements (GET), /api/statements/:id (PUT/DELETE)
// Storage: Workers KV binding MEM. Protect the site with Cloudflare Access.
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json' } });

export async function onRequest({ request, env, params }) {
  // Only serve data via the Access-protected custom domain; *.pages.dev bypasses Access.
  if (new URL(request.url).hostname !== 'ccc.togkf.in') return json({ error: 'forbidden' }, 403);
  const p = params.path || [], m = request.method;
  if (!env.MEM) return json({ error: 'KV binding MEM missing' }, 500);

  if (p[0] === 'memory' || p[0] === 'settings') {
    if (m === 'GET') return json((await env.MEM.get(p[0], 'json')) || {});
    if (m === 'PUT') { await env.MEM.put(p[0], JSON.stringify(await request.json())); return json({ ok: true }); }
  }
  if (p[0] === 'statements') {
    const id = p[1];
    if (!id && m === 'GET') {
      const keys = [];
      let cursor;
      do { const r = await env.MEM.list({ prefix: 'stmt:', cursor }); keys.push(...r.keys); cursor = r.list_complete ? null : r.cursor; } while (cursor);
      const all = await Promise.all(keys.map(k => env.MEM.get(k.name, 'json')));
      return json(all.filter(Boolean));
    }
    if (id && !/^\d{4}-\d{2}-\d{2}$/.test(id)) return json({ error: 'bad id' }, 400);
    if (id && m === 'PUT') { await env.MEM.put('stmt:' + id, JSON.stringify(await request.json())); return json({ ok: true }); }
    if (id && m === 'DELETE') { await env.MEM.delete('stmt:' + id); return json({ ok: true }); }
  }
  return json({ error: 'not found' }, 404);
}
