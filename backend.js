// 로그인, 기록 저장, 사진, 표지 검색, 백업을 맡는 파일. index.html은 window.claude.use(...)로 이 기능들을 써요.
{
const C = window.CONFIG || {}, sb = C.url && C.key ? supabase.createClient(C.url, C.key) : null;
const cache = {}, subs = {};
const ok = ({ data, error }) => { if (error) throw { code: /^(42501|23514)$/.test(error.code) ? 'invalid_argument' : 'unavailable', message: error.message }; return data; };
const emit = c => subs[c]?.({ docs: Object.entries(cache[c]).map(([id, d]) => ({ id, data: () => d })), metadata: { fromCache: false } });
async function load(c) {
  const all = {};
  for (let i = 0; ; i += 1000) {
    const rows = ok(await sb.from('docs').select('id,data').eq('col', c).order('id').range(i, i + 999));
    for (const r of rows) all[r.id] = r.data;
    if (rows.length < 1000) break;
  }
  cache[c] = all; emit(c);
}
const put = async (c, id, data) => { ok(await sb.from('docs').upsert({ col: c, id, data })); (cache[c] ??= {})[id] = data; emit(c); };
const doc = (c, id) => ({
  id,
  set: d => put(c, id, d),
  update: async d => {
    const row = ok(await sb.from('docs').select('data').eq('col', c).eq('id', id).maybeSingle());
    if (!row) throw { code: 'invalid_argument' };
    await put(c, id, { ...row.data, ...d });
  },
  delete: async () => { ok(await sb.from('docs').delete().eq('col', c).eq('id', id)); delete cache[c]?.[id]; emit(c); },
});
const db = {
  doc: p => doc(...p.split('/')),
  collection: c => ({
    doc: () => doc(c, crypto.randomUUID()),
    add: async d => { const r = doc(c, crypto.randomUUID()); await r.set(d); return r; },
    onSnapshot: (next, fail) => { subs[c] = next; load(c).catch(fail); },
  }),
};
const assets = { upload: async blob => { const id = crypto.randomUUID() + '.jpg'; ok(await sb.storage.from('photos').upload(id, blob, { contentType: 'image/jpeg' })); return { id }; } };
window.photoUrl = id => sb ? sb.storage.from('photos').getPublicUrl(id).data.publicUrl : '';
const session = sb ? sb.auth.getSession().then(r => r.data.session) : Promise.resolve(null);
window.claude = { use: async k => { const s = await session; return k === 'user' ? { canEdit: async () => !!s } : !s ? null : k === 'db' ? db : k === 'assets' ? assets : null; } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) for (const c in subs) load(c).catch(() => {}); });

// 방문자용 책장
window.publicShelf = async () => { if (!sb) return []; const { data, error } = await sb.rpc('public_shelf'); return error ? null : data; };
// 여러 개를 한 번에 저장하고 화면을 새로 고침
const COLS = ['games', 'plays', 'bgg', 'ledger'];
window.bulkPut = async rows => { for (let i = 0; i < rows.length; i += 200) ok(await sb.from('docs').upsert(rows.slice(i, i + 200))); for (const c of new Set(rows.map(r => r.col))) await load(c); };
window.freshCol = async c => { await load(c); return cache[c]; };

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
addEventListener('DOMContentLoaded', async () => {
  const s = await session, main = document.querySelector('main');
  if (!sb) { main.prepend(el('p', { textContent: '아직 저장소를 연결하지 않았어요. config.js를 채워 주세요.' })); return; }
  const msg = el('p', { role: 'status' });
  if (!s) {
    const mail = el('input', { type: 'email', id: 'l-mail', autocomplete: 'username', required: true }), pw = el('input', { type: 'password', id: 'l-pw', autocomplete: 'current-password', required: true });
    const f = el('form', { id: 'login' }, el('label', {}, '이메일', mail), el('label', {}, '비밀번호', pw), el('button', { className: 'go', textContent: '로그인' }), msg);
    const box = el('details', { id: 'loginbox' }, el('summary', { textContent: '주인 로그인' }), f); f.style.maxWidth = '420px';
    f.onsubmit = async e => { e.preventDefault(); const { error } = await sb.auth.signInWithPassword({ email: mail.value, password: pw.value }); if (error) msg.textContent = '이메일이나 비밀번호를 확인해 주세요.'; else location.reload(); };
    main.append(box); return;
  }
  const file = el('input', { type: 'file', accept: '.json', hidden: true, id: 'restore' });
  const btn = (t, f) => el('button', { type: 'button', className: 'x', textContent: t, onclick: f });
  file.onchange = async () => {
    try {
      const d = JSON.parse(await file.files[0].text()), rows = COLS.flatMap(c => Object.entries(d[c] || {}).map(([id, data]) => ({ col: c, id, data })));
      if (!rows.length) throw 0;
      await bulkPut(rows);
      msg.textContent = rows.length + '개를 가져왔어요.';
    } catch { msg.textContent = '백업 파일을 가져오지 못했어요.'; }
    file.value = '';
  };
  main.append(el('div', { className: 'act' }, btn('백업 저장', () => {
    if (!COLS.every(c => cache[c])) { msg.textContent = '기록을 다 불러온 뒤에 눌러 주세요.'; return; }
    const u = URL.createObjectURL(new Blob([JSON.stringify(cache)], { type: 'application/json' })); el('a', { href: u, download: 'playnote-backup.json' }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  }), btn('백업 가져오기', () => file.click()), btn('로그아웃', async () => { await sb.auth.signOut(); location.reload(); }), file), msg);

  // 표지 찾기
  const call = async (body) => {
    const t = (await sb.auth.getSession()).data.session?.access_token;
    const r = await fetch(C.url + '/functions/v1/cover', { method: 'POST', headers: { apikey: C.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw Error('긱 자동 검색은 아직 켜지 않았어요. 지금은 담기 버튼이나 이미지 붙여넣기를 써 주세요.'); });
    if (!r.ok) throw Error((await r.json().catch(() => ({}))).error || '표지 검색을 아직 쓸 수 없어요.');
    return r;
  };
  for (const id of ['p-cover', 'g-photo']) {
    const input = document.getElementById(id), form = input.form, out = el('div', { className: 'found' }), note = el('p', { role: 'status' });
    let turn = 0;
    const reset = () => { turn++; out.replaceChildren(); note.textContent = ''; };
    const find = el('button', { type: 'button', textContent: '긱에서 표지 찾기', onclick: async () => {
      const q = form.elements.name.value.trim(); if (!q) return; reset(); const my = turn; note.textContent = '찾는 중…';
      try {
        const { games } = await (await call({ q })).json(); if (my !== turn) return;
        note.textContent = games.length ? '맞는 표지를 눌러 주세요.' : '찾지 못했어요. 영어 이름으로도 해 보세요.';
        out.replaceChildren(...games.map(g => el('button', { type: 'button', onclick: async () => {
          const my2 = turn; note.textContent = '가져오는 중…';
          try {
            const b = await (await call({ img: g.image })).blob(); if (my2 !== turn) return;
            const d = new DataTransfer(); d.items.add(new File([b], 'cover', { type: b.type })); input.files = d.files;
            input.dispatchEvent(new Event('change', { bubbles: true })); reset(); note.textContent = '표지를 넣었어요.';
          } catch (e) { note.textContent = e.message; }
        } }, el('img', { src: /^https:\/\/cf\.geekdo-images\.com\//.test(g.thumb) ? g.thumb : '', alt: '' }), g.name + (g.year ? ' (' + g.year + ')' : ''))));
      } catch (e) { if (my === turn) note.textContent = e.message; }
    } });
    form.elements.name.addEventListener('input', reset); form.closest('dialog').addEventListener('close', reset);
    input.closest('label').after(find, note, out);
  }
});
}
