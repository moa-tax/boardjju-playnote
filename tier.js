// 티어표와 이미지로 저장하기(티어표, 플레이 결산). index.html의 window.app을 써요.
{
const T = [['S', '#ff8a80'], ['A', '#ffb36b'], ['B', '#ffd043'], ['C', '#b5e08a'], ['D', '#8fd6e8'], ['F', '#c9b8f0']], KEYS = T.map(t => t[0]);
const FILL = ['#ffd043', '#8fd6e8', '#ffb3a7', '#f7e3b5', '#ffa94d', '#b9d9f5'];
let db, pick = null, only = '', pend = {}, queue = Promise.resolve();
const owner = () => !document.body.classList.contains('ro');
// 기준(only)마다 티어표가 따로 있어요. 전체는 game.tier·tpos에, 나머지는 game.tiers[기준] = [티어, 순서]에 저장해요
const at = (g, b = only) => { const t = b ? g.tiers?.[b] : [g.tier, g.tpos]; return Array.isArray(t) && KEYS.includes(t[0]) ? t : null; };
const tierOf = (g, b) => at(g, b)?.[0] || '', posOf = (g, b) => at(g, b)?.[1] || 0;
const spot = (g, t, p) => { if (!only) return { tier: t || null, tpos: t ? p : null }; const { [only]: _, ...rest } = g.tiers || {}; return { tiers: t ? { ...rest, [only]: [t, p] } : rest }; };
const years = () => [...new Set([...app.plays.map(p => String(p.date).slice(0, 4)), ...app.games.flatMap(g => Object.keys(g.tiers || {}))].filter(y => /^\d{4}$/.test(y)))].sort().reverse().slice(0, 4);
const kinds = () => [['', '전체'], ...years().map(y => [y, y + '년 플레이']), ['played', '해본 게임'], ['owned', '보유 게임'], ['other', '안 가진 게임']];
function fits() {
  if (/^\d{4}$/.test(only)) { const ids = new Set(app.plays.filter(p => String(p.date).startsWith(only + '-')).map(p => app.game(p)?.id)); return g => ids.has(g.id); }
  return { played: g => tried(g), owned: g => g.owned, other: g => !g.owned }[only] || (() => true);
}
const list = (t, b) => app.games.filter(g => tierOf(g, b) === t).sort((x, y) => posOf(x, b) - posOf(y, b));
// 전체 티어표에는 있고 이 티어표에는 아직 없는 게임
const rest = () => { const ok = fits(); return only ? KEYS.flatMap(t => list(t, '')).filter(g => ok(g) && !tierOf(g)) : []; };
// BGG TOP 100에서 불만 켠 게임은 아직 등록 전이라, 티어에 넣을 때 함께 등록해요
const extra = () => app.bgg.filter(b => !app.bg(b)).map(b => ({ id: 'bgg-' + b.id, name: b.name, alias: [b.en], bgg: b.id, done: app.isLit(b), fresh: true }));
const tried = g => +(g.fresh ? g.done : app.played(g)); // 해본 게임을 앞에
const hit = (g, q) => app.key([g.name, ...(g.alias || [])].join(' ')).includes(q);
// 검색하면 안 가졌거나 안 해본 게임까지, 등록한 게임과 BGG TOP 100 전체에서 찾아요
const pool = q => [...app.games.filter(g => !tierOf(g) && (q || !g.exp && !g.out && (g.owned || app.played(g)))), ...extra().filter(g => q || g.done)]
  .filter(q ? g => hit(g, q) : fits())
  .sort((a, b) => (typeof a.top === 'number' ? a.top : 1e9) - (typeof b.top === 'number' ? b.top : 1e9) || tried(b) - tried(a) || String(a.name).localeCompare(String(b.name), 'ko'));
const find = id => app.games.find(g => g.id === id) || extra().find(g => g.id === id);

const tile = g => `<button class="tg" draggable="true" data-a="tpick" data-id="${app.esc(g.id)}" aria-pressed="${pick === g.id}" title="${app.esc(g.name)}">${app.cover(g.name, app.pic(g)).replace('<img ', '<img draggable="false" ')}<span>${app.esc(g.name)}</span></button>`;
function view(q) {
  if (only && !kinds().some(([k]) => k === only)) only = '';
  const p = pool(q), g = pick && find(pick), more = q ? 0 : rest().length, word = app.$('q').value.trim();
  const on = q ? app.games.filter(g => tierOf(g) && hit(g, q)) : [], same = q && [...p, ...on].some(g => app.key(g.name) === q);
  const chips = kinds().map(([k, t]) => `<button data-a="tonly" data-k="${k}" aria-pressed="${only === k}">${t}</button>`).join('');
  const bar = g ? `<div id="tbar" role="group" aria-label="${app.esc(g.name)} 옮기기"><b>${app.esc(g.name)}</b><div>${T.map(([k, c]) => `<button class="tdrop" data-t="${k}" data-a="tset" data-k="${k}" style="background:${c}" aria-pressed="${tierOf(g) === k}">${k}</button>`).join('')}</div><div>${tierOf(g) ? '<button data-a="tmove" data-n="-1" aria-label="앞으로">◀</button><button data-a="tmove" data-n="1" aria-label="뒤로">▶</button><button data-a="tset" data-k="">빼기</button>' : ''}<button data-a="tpick" data-id="${app.esc(g.id)}">닫기</button></div></div>` : `<div id="tbar" aria-hidden="true"><b>여기에 끌어다 놓아도 돼요</b><div>${T.map(([k, c]) => `<span class="tdrop" data-t="${k}" style="background:${c}">${k}</span>`).join('')}</div></div>`;
  return `<div class="flt" role="group" aria-label="티어표 기준">${chips}<button data-a="timg" class="x" style="margin-left:auto">티어표 이미지로 저장</button></div>
<p class="meta">${only ? `<b>${kinds().find(([k]) => k === only)[1]}</b> 티어표예요. 다른 티어표와 따로 저장돼요.` : '<b>전체</b> 티어표예요. 위에서 다른 기준을 고르면 티어를 따로 매길 수 있어요.'}</p>${more ? `<button data-a="tcopy">전체 티어표에서 ${more}개 가져오기</button>` : ''}
<div class="board"><div class="tiers">${T.map(([k, c]) => `<div class="tier" data-t="${k}"><b style="background:${c}">${k}</b><div>${list(k).map(tile).join('')}</div></div>`).join('')}</div>
<aside class="dock" aria-label="아직 안 나눈 게임">${bar}<p class="meta">${q ? `"${app.esc(word)}" 검색 결과예요.` : `아직 안 나눈 게임 ${p.length}개. 안 가진 게임은 위에서 검색하면 나와요.`}</p>
${on.map(g => `<p class="meta">${app.esc(g.name)}: 이 티어표의 ${tierOf(g)} 티어에 있어요.</p>`).slice(0, 3).join('')}${q && !same ? `<button class="x" data-a="tnew" data-n="${app.esc(word)}">"${app.esc(word)}" 새 게임으로 추가</button>` : ''}
<div class="tier pool" data-t=""><div>${p.map(tile).join('') || `<p>${q ? '맞는 게임이 없어요.' : '여기에 남은 게임이 없어요.'}</p>`}</div></div></aside></div>`;
}
// 화면을 먼저 바꾸고 저장은 차례대로 해요. 저장에 실패하면 원래 자리로 돌려놔요.
function save(g, tier, tpos) {
  const id = g.id, fresh = g.fresh, now = spot(g, tier, tpos), old = Object.fromEntries(Object.keys(now).map(k => [k, g[k] ?? null])), all = pend[id] = { ...pend[id], ...now };
  if (fresh) app.games.push({ id, name: g.name, bgg: g.bgg, done: !!g.done, pri: 2, ...now }); else Object.assign(g, now);
  queue = queue.then(async () => {
    try { await (fresh ? db.doc('games/' + id).set({ name: g.name, bgg: g.bgg, done: !!g.done, pri: 2, at: Date.now(), ...now }) : db.doc('games/' + id).update(now)); if (pend[id] === all) delete pend[id]; }
    catch {
      if (pend[id] === all) { delete pend[id]; const x = app.games.find(x => x.id === id); if (x) fresh ? app.games.splice(app.games.indexOf(x), 1) : Object.assign(x, old); }
      app.nav(); app.view(); app.toast('저장하지 못해서 원래 자리로 돌렸어요. 잠시 후 다시 해 주세요.');
    }
  });
}
addEventListener('beforeunload', e => { if (Object.keys(pend).length) e.preventDefault(); });
function place(id, tier, before, after) {
  const g = find(id); if (!g || !owner() || before === id || after === id) return;
  if (!tier) { if (tierOf(g)) save(g, null, null); }
  else {
    const l = list(tier).filter(x => x.id !== id); let i = before ? l.findIndex(x => x.id === before) : after ? l.findIndex(x => x.id === after) + 1 : l.length; if (i < 0) i = l.length;
    const a = l[i - 1] && posOf(l[i - 1]), b = l[i] && posOf(l[i]), n = a == null ? (b == null ? 1 : b - 1) : b == null ? a + 1 : (a + b) / 2;
    if (a != null && b != null && (n <= a || n >= b)) { l.splice(i, 0, g); l.forEach((x, j) => save(x, tier, j + 1)); } else save(g, tier, n);
  }
  app.nav(); app.view();
}
let drag = null;
document.addEventListener('dragstart', e => { const t = e.target.closest?.('.tg'); if (!t || !owner()) return; drag = t.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); });
document.addEventListener('dragend', () => { drag = null; mark(); });
const mark = t => { document.querySelectorAll('.over').forEach(x => x !== t && x.classList.remove('over')); t?.classList.add('over'); };
document.addEventListener('dragover', e => { const t = drag && e.target.closest?.('.tier,.tdrop'); if (drag) mark(t); if (t) e.preventDefault(); });
document.addEventListener('drop', e => {
  const t = drag && e.target.closest?.('.tier,.tdrop'); if (!t) return; e.preventDefault();
  const id = drag, on = e.target.closest('.tg'); drag = null; pick = null;
  const r = on?.getBoundingClientRect(), left = r && e.clientX < r.left + r.width / 2;
  place(id, t.dataset.t, left ? on.dataset.id : null, on && !left ? on.dataset.id : null);
});

// ---- 이미지 만들기 ----
const raw = s => String(s || '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
const get = u => new Promise(done => { if (!u) return done(null); const m = new Image(); m.crossOrigin = 'anonymous'; setTimeout(() => done(null), 8000); m.onload = () => done(m); m.onerror = () => done(null); m.src = u; });
async function art(g, name) { const main = raw(app.pic(g)), spare = app.bgg.find(b => g?.bgg ? b.id === g.bgg : app.key(b.name) === app.key(name))?.img; return { id: g?.id, main: app.pic(g), name, img: await get(main) || (spare && spare !== main ? await get(spare) : null), blocked: !!main }; }
function wrap(x, text, w, max) {
  const out = ['']; for (const ch of String(text)) { if (x.measureText(out.at(-1) + ch).width <= w) out[out.length - 1] += ch; else if (out.length < max) out.push(ch.trim()); else { out[out.length - 1] = out.at(-1).slice(0, -1) + '…'; break; } }
  return out;
}
function paint(x, a, l, t, s) {
  x.save(); x.beginPath(); x.roundRect(l, t, s, s, s * .1); x.clip();
  if (a.img) { x.fillStyle = '#fff'; x.fillRect(l, t, s, s); const k = Math.max(s / a.img.width, s / a.img.height), w = a.img.width * k, h = a.img.height * k; x.imageSmoothingQuality = 'high'; x.drawImage(a.img, l + (s - w) / 2, t + (s - h) / 2, w, h); }
  else { let h = 0; for (const c of a.name) h = (h * 31 + c.charCodeAt(0)) >>> 0; x.fillStyle = FILL[h % 6]; x.fillRect(l, t, s, s); x.fillStyle = '#2c1517'; x.textAlign = 'center'; x.textBaseline = 'middle'; const f = s * .15; x.font = f + 'px Jua'; const ls = wrap(x, a.name, s * .86, 4); ls.forEach((r, i) => x.fillText(r, l + s / 2, t + s / 2 + (i - (ls.length - 1) / 2) * f * 1.2)); }
  x.restore();
}
const fonts = text => Promise.race([Promise.all(['40px Jua', '20px "Noto Sans KR"', '700 20px "Noto Sans KR"'].map(f => document.fonts.load(f, text).catch(() => {}))), new Promise(r => setTimeout(r, 4000))]);
function sheet(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return [c, x]; }
function text(x, s, l, t, font, color = '#2c1517', align = 'left') { x.font = font; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillText(s, l, t); }
function head(x, w, title, sub) { x.fillStyle = '#d5322e'; x.fillRect(0, 0, w, 170); text(x, title, 50, 92, '60px Jua', '#fff'); text(x, sub, 50, 136, '26px "Noto Sans KR"', '#fff'); }

async function tierImage() {
  const kind = only ? kinds().find(([k]) => k === only)[1] + ' · ' : '', rows = await Promise.all(T.map(async ([k, c]) => [k, c, await Promise.all(list(k).map(g => art(g, g.name)))])), all = rows.flatMap(r => r[2]);
  await fonts('여름쮸 보드게임 티어표SABCDF…0123456789 ·' + kind + all.map(a => a.name).join(''));
  const W = 1200, L = 130, N = 7, G = 12, s = (W - L - G * (N + 1)) / N, high = n => Math.max(1, Math.ceil(n / N)) * (s + G) + G;
  const [c, x] = sheet(W, 170 + rows.reduce((h, r) => h + high(r[2].length) + 6, 0));
  head(x, W, '여름쮸 보드게임 티어표', `${kind}${all.length}개 게임`); let y = 176;
  for (const [k, color, as] of rows) {
    const h = high(as.length); x.fillStyle = '#ffeceb'; x.fillRect(0, y, W, h); x.fillStyle = color; x.fillRect(0, y, L, h); text(x, k, L / 2, y + h / 2 + 24, '68px Jua', '#2c1517', 'center');
    as.forEach((a, i) => paint(x, a, L + G + i % N * (s + G), y + G + Math.floor(i / N) * (s + G), s)); y += h + 6;
  }
  return [c, all];
}
async function recapImage(unit, y, m, names) {
  const at = unit === 'y' ? `${y}-` : `${y}-${String(m).padStart(2, '0')}-`, ps = app.plays.filter(p => String(p.date).startsWith(at)); if (!ps.length) return [null, []];
  const by = new Map(); for (const p of ps) { const g = app.game(p), n = g?.name || p.name || '', k = g?.id || app.key(n), o = by.get(k) || { g, n, c: 0 }; o.c++; by.set(k, o); }
  const gs = [...by.values()].sort((a, b) => b.c - a.c || a.n.localeCompare(b.n, 'ko')), as = await Promise.all(gs.map(o => art(o.g, o.n)));
  const mins = ps.reduce((s, p) => s + (+p.minutes || 0), 0), who = {}; for (const p of ps) for (const q of app.people(p)) who[q.n] = (who[q.n] || 0) + 1;
  const people = names ? Object.entries(who).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n} ${c}판`).join(' · ') : '';
  const title = unit === 'y' ? `${y}년 플레이 결산` : `${y}년 ${m}월 플레이 결산`;
  await fonts(title + '여름쮸 보드게임플레이한 날함께시간분판개일 ·×…0123456789' + people + gs.map(o => o.n).join(''));
  const W = 1080, P = 50, N = gs.length <= 2 ? 2 : gs.length <= 9 ? 3 : gs.length <= 24 ? 4 : gs.length <= 60 ? 5 : 6, G = 22, s = (W - P * 2 - G * (N - 1)) / N, H = s + 78;
  const [, probe] = sheet(1, 1); probe.font = '24px "Noto Sans KR"'; const pl = people ? wrap(probe, '함께한 사람  ' + people, W - P * 2, 4) : [];
  const top = 330 + (pl.length ? pl.length * 34 + 16 : 0), [c, x] = sheet(W, top + Math.ceil(gs.length / N) * (H + 14) + 24);
  head(x, W, title, '여름쮸 보드게임');
  const st = [['플레이', ps.length + '판'], ['게임', gs.length + '개'], ['게임한 날', new Set(ps.map(p => p.date)).size + '일'], ...(mins ? [['시간', mins < 60 ? mins + '분' : Math.round(mins / 60) + '시간']] : [])];
  st.forEach(([a, b], i) => { const l = P + i * (W - P * 2) / st.length; text(x, a, l, 222, '24px "Noto Sans KR"', '#74595b'); text(x, b, l, 280, '52px Jua'); });
  pl.forEach((r, i) => text(x, r, P, 336 + i * 34, '24px "Noto Sans KR"', '#74595b'));
  gs.forEach((o, i) => {
    const l = P + i % N * (s + G), t = top + Math.floor(i / N) * (H + 14); paint(x, as[i], l, t, s);
    if (o.c > 1) { x.font = '34px Jua'; const b = `×${o.c}`, w = x.measureText(b).width + 26; x.fillStyle = '#ffd043'; x.beginPath(); x.roundRect(l + s - w - 8, t + 8, w, 48, 14); x.fill(); text(x, b, l + s - w / 2 - 8, t + 44, '34px Jua', '#2c1517', 'center'); }
    x.font = '700 23px "Noto Sans KR"'; wrap(x, o.n, s, 2).forEach((r, j) => text(x, r, l, t + s + 30 + j * 29, '700 23px "Noto Sans KR"'));
  });
  return [c, as];
}
// 막힌 표지를 붙여넣으면 내 사진 보관함에 올리고 다시 그려요
let fix = null, now = '';
async function fill(f) {
  const a = fix; if (!a || !f) return; fix = null; let ok = false;
  const done = await app.run(async () => { const photo = await app.photo({ files: [f] }); if (photo) { await db.doc('games/' + a.id).update({ photo }); ok = true; } });
  if (done && ok) { app.toast(a.name + ' 표지를 채웠어요.'); if (dlg.open) draw(now); } else fix = a;
}
document.addEventListener('paste', e => { if (!dlg?.open || !fix) return; const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); fill(f); } else app.toast('이미지가 복사되지 않았어요. "이미지 복사"를 골라 주세요.'); });
let dlg, turn = 0, url = '', unit = 'm', ry = 0, rm = 0, names = false;
function open(kind) {
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'imgd'; dlg.setAttribute('aria-labelledby', 'im-t'); document.body.append(dlg); dlg.addEventListener('close', () => { turn++; }); }
  app.close(); if (kind === 'recap' && !ry) { const d = new Date(); ry = d.getFullYear(); rm = d.getMonth() + 1; }
  draw(kind); dlg.showModal();
}
async function draw(kind) {
  now = kind; fix = null; document.body.append(app.$('toast')); const my = ++turn, recap = kind === 'recap', b = (k, t) => `<button data-a="runit" data-k="${k}" aria-pressed="${unit === k}">${t}</button>`;
  dlg.innerHTML = `<h2 id="im-t">${recap ? '플레이 결산' : '티어표 이미지'}</h2>${recap ? `<div class="flt" style="margin-top:14px">${b('m', '월별')}${b('y', '연간')}<button data-a="rstep" data-n="-1" aria-label="이전">‹</button><b id="im-p">${ry}년${unit === 'm' ? ` ${rm}월` : ''}</b><button data-a="rstep" data-n="1" aria-label="다음">›</button></div><label class="c"><input type="checkbox" id="im-n" ${names ? 'checked' : ''}>함께한 사람 이름 넣기</label>` : ''}<div id="im-v"><p role="status">이미지를 만드는 중…</p></div><div class="foot"><button data-a="close">닫기</button><button class="go" id="im-s" data-a="imsave" disabled>이미지 저장</button></div>`;
  if (recap) dlg.querySelector('#im-n').onchange = e => { names = e.target.checked; draw(kind); };
  const v = dlg.querySelector('#im-v');
  try {
    const [c, as] = recap ? await recapImage(unit, ry, rm, names) : await tierImage(); if (my !== turn) return;
    if (!c || !as.length) { v.innerHTML = `<p>${recap ? '이 기간에는 플레이 기록이 없어요.' : '이 티어표에는 넣은 게임이 아직 없어요.'}</p>`; return; }
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); if (my !== turn) return; if (!blob) throw 0;
    URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
    const im = Object.assign(new Image(), { src: url, alt: '만든 이미지 미리보기' }); v.replaceChildren(im);
    const no = as.filter(a => !a.img && a.blocked);
    if (no.length) {
      const a = fix = no.find(a => a.id) || null, box = document.createElement('div'); box.className = 'fix';
      box.innerHTML = `<h3>표지 채우기 (${no.length}개 남음)</h3><p class="meta">원래 사이트가 이미지 합치기를 막아서 이름으로 나왔어요. 한 번만 채우면 다음부터는 표지로 나와요.</p>${a ? `<div><img src="${a.main}" alt="${app.esc(a.name)} 표지"><p><b>${app.esc(a.name)}</b>\n1. 왼쪽 그림을 마우스 오른쪽 버튼으로 눌러 "이미지 복사"를 골라요.\n2. 바로 Ctrl+V를 눌러요.</p></div><label>휴대폰이면 저장한 이미지를 골라 주세요<input type="file" accept="image/*" id="im-f"></label>` : ''}`;
      v.prepend(box); const f = box.querySelector('#im-f'); if (f) f.onchange = () => fill(f.files[0]);
    }
    dlg.querySelector('#im-s').disabled = false; dlg.dataset.file = recap ? `play-${ry}${unit === 'm' ? '-' + String(rm).padStart(2, '0') : ''}.png` : 'boardgame-tier.png';
  } catch { if (my === turn) v.innerHTML = '<p>이미지를 만들지 못했어요. 잠시 후 다시 해 주세요.</p>'; }
}
window.Tier = {
  KEYS, view, start: d => { db = d; }, count: () => app.games.filter(g => KEYS.includes(g.tier) || Object.keys(g.tiers || {}).length).length,
  patch: a => { for (const id in pend) { const g = a.find(g => g.id === id); if (g) Object.assign(g, pend[id]); else if (id.startsWith('bgg-')) { const x = app.games.find(g => g.id === id); if (x) a.push(x); } } return a; },
  // 게임 수정 창에서 티어를 바꿨을 때 저장할 값
  field: (t, old) => t === (old?.tier || '') ? {} : t ? { tier: t, tpos: (list(t, '').at(-1)?.tpos || 0) + 1 } : { tier: null, tpos: null },
  actions: {
    tpick: b => { if (!owner()) return; const id = b.dataset.id; pick = pick === id ? null : id; app.view(); document.querySelector(`.tg[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); },
    tset: b => { const id = pick, k = b.dataset.k, g = find(id), was = g ? tierOf(g) : ''; if (was === k) return; if (!was) pick = null; place(id, k); },
    tmove: b => { const g = find(pick), t = tierOf(g), l = list(t), i = l.indexOf(g), n = +b.dataset.n; if (n < 0 ? i > 0 : i < l.length - 1) place(g.id, t, n < 0 ? l[i - 1].id : null, n > 0 ? l[i + 1].id : null); document.querySelector(`[data-a=tmove][data-n="${n}"]`)?.focus({ preventScroll: true }); },
    tcopy: () => {
      const board = only, gs = rest(); for (const g of gs) { const t = tierOf(g, ''), l = list(t); save(g, t, l.length ? posOf(l.at(-1)) + 1 : 1); }
      app.nav(); app.view(); app.toast(gs.length + '개를 가져왔어요. 여기서 바꿔도 전체 티어표는 그대로예요.', async () => { const was = only; only = board; for (const { id } of gs) { const g = app.games.find(g => g.id === id); if (g && tierOf(g)) save(g, null, null); } only = was; app.nav(); app.view(); });
    },
    tonly: b => { pick = null; only = b.dataset.k; app.view(); }, tnew: b => app.openGame(null, { name: b.dataset.n, done: true }), timg: () => open('tier'), recap: () => open('recap'),
    runit: b => { unit = b.dataset.k; draw('recap'); },
    rstep: b => { const n = +b.dataset.n; if (unit === 'y') ry += n; else { const d = new Date(ry, rm - 1 + n, 1); ry = d.getFullYear(); rm = d.getMonth() + 1; } draw('recap'); },
    imsave: () => { const a = document.createElement('a'); a.href = url; a.download = dlg.dataset.file; a.click(); },
  },
};
}
