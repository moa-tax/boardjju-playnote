// 보드게임긱에서 표지를 찾아 주는 서버 함수. 비밀값 BGG_TOKEN이 필요해요.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const text = (s: string) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

async function isOwner(req: Request) {
  const r = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/owner?select=uid', {
    headers: { apikey: req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '', Authorization: req.headers.get('Authorization') || '' },
  });
  return r.ok && (await r.json()).length === 1;
}
async function geek(path: string) {
  const r = await fetch('https://boardgamegeek.com/xmlapi2/' + path, { headers: { Authorization: 'Bearer ' + Deno.env.get('BGG_TOKEN') } });
  if (r.status === 401 || r.status === 403) throw new Error('긱 인증키를 확인해 주세요.');
  if (!r.ok) throw new Error('보드게임긱이 응답하지 않아요. 잠시 후 다시 해 주세요.');
  return await r.text();
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    if (!(await isOwner(req))) return json({ error: '로그인이 필요해요.' }, 401);
    const { q, img } = await req.json();
    if (img) {
      const u = new URL(String(img));
      if (u.protocol !== 'https:' || u.hostname !== 'cf.geekdo-images.com') return json({ error: '가져올 수 없는 이미지예요.' }, 400);
      const r = await fetch(u, { redirect: 'error' });
      const type = r.headers.get('Content-Type') || '';
      if (!r.ok || !type.startsWith('image/')) return json({ error: '이미지를 가져오지 못했어요.' }, 502);
      return new Response(r.body, { headers: { ...cors, 'Content-Type': type } });
    }
    const name = String(q || '').trim().slice(0, 100);
    if (!name) return json({ games: [] });
    if (!Deno.env.get('BGG_TOKEN')) return json({ error: '긱 인증키가 아직 없어요.' }, 503);
    const found = await geek('search?type=boardgame&query=' + encodeURIComponent(name));
    const ids = [...new Set([...found.matchAll(/<item[^>]*\bid="(\d+)"/g)].map((m) => m[1]))].slice(0, 12);
    if (!ids.length) return json({ games: [] });
    const xml = await geek('thing?id=' + ids.join(','));
    const games = [...xml.matchAll(/<item\b[^>]*\bid="(\d+)"[^>]*>([\s\S]*?)<\/item>/g)].map(([, id, b]) => ({
      id: +id,
      name: text(b.match(/<name\s+type="primary"[^>]*\bvalue="([^"]*)"/)?.[1] || ''),
      year: b.match(/<yearpublished\s+value="(\d+)"/)?.[1] || '',
      thumb: text(b.match(/<thumbnail>\s*(.*?)\s*<\/thumbnail>/)?.[1] || ''),
      image: text(b.match(/<image>\s*(.*?)\s*<\/image>/)?.[1] || ''),
    })).filter((g) => g.image).sort((a, b) => ids.indexOf(String(a.id)) - ids.indexOf(String(b.id)));
    return json({ games });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : '문제가 생겼어요.' }, 502);
  }
});
