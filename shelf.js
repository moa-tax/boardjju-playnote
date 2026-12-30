// 책장: 필터, 상세 보기, 카드 규격과 슬리브, 방출, 구매 장부, 예전 책장 옮기기
{
const GENRES = ['파티', '전략', '협력', '추리·추론', '가족', '심리전', '퍼즐', '카드', '경제·협상', '레이싱', '머더미스터리'];
const STATES = ['미확인', '미작업', '일부 완료', '완료', '불필요'], CHECKS = ['슬리브 완료', '박스 아트 테이프 완료', '컴포넌트 업그레이드', '확장판 보유'];
const KINDS = ['새 상품', '중고 단독', '중고 묶음', '펀딩', '선물'], LKINDS = ['신품', '중고', '무료', '펀딩', '판매'];
const st = { f: 'base', g: new Set(), two: false, people: '', time: '', level: '', sf: '', by: 'size', bucket: '', yr: '', mo: '' };
const open = { sleeve: false, ledger: false };
let ledger = [], shown = [], db = null;
const owner = () => !document.body.classList.contains('ro');
const opt = (v, t, cur) => `<option value="${app.esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${app.esc(t)}</option>`;
const digits = s => (String(s || '').match(/\d+/g) || []).map(Number);
const span = (a, b, u) => a ? (b && b !== a ? a + '~' + b : a) + u : '';
// 숫자 칸이 없는 예전 기록은 "2~4명" 같은 글자에서 읽어요
const own = g => { const p = digits(g.players), t = digits(g.time); return { low: g.low ?? p[0], high: g.high ?? p.at(-1), short: g.short ?? t[0], long: g.long ?? t.at(-1), weight: g.weight, genres: g.genres?.length ? g.genres : null }; };
const facts = g => { const a = own(g); if (!g.exp) return a; const p = app.games.find(x => !x.exp && x.name === g.parent); if (!p) return a; const b = own(p); for (const k in a) a[k] ??= b[k]; return a; };
const linked = r => app.games.filter(g => r.games?.includes(g.id) || (!r.games?.length && [g.name, ...(g.alias || [])].some(n => r.name.split(' + ').some(m => app.key(m) === app.key(n)))));
const buys = g => ledger.filter(r => linked(r).includes(g));
const match = (g, f) => f === 'out' ? !!g.out : g.out ? false : f === 'wait' ? !!g.wait : f === 'fund' ? g.buyKind === '펀딩' || buys(g).some(r => r.kind === '펀딩') : !!g.owned && (f === 'all' || !!g.exp === (f === 'exp'));
const rowsOf = g => g.mySizes || g.card?.rows || [];
const state = g => g.checks?.[0] ? '완료' : g.sleeveState || '미확인';
const money = (r) => r.amount == null ? '금액 미정' : r.currency === 'KRW' ? app.won(r.amount) : r.amount.toLocaleString() + ' ' + r.currency;

function group(g, r) {
  const label = String(r[4] || g.brand || '').trim().replace(/(\d)\s*[xX×*＊]\s*(\d)/g, '$1×$2').replace(/(\d)\s*mm/ig, '$1').replace(/\s+/g, ' ');
  if (st.by === 'card') return r[0] ? r[0] + '×' + r[1] + ' mm' : '카드 미등록';
  if (st.by === 'product') return label || '제품 미등록';
  const m = label.match(/(\d+(?:\.\d+)?)×(\d+(?:\.\d+)?)/);
  return m ? +m[1] + '×' + +m[2] + ' mm' : '슬리브 규격 미등록';
}
const bins = g => rowsOf(g).length ? rowsOf(g) : [[]];
function sleeves() {
  const groups = new Map(); let n = 0;
  for (const g of shown) for (const r of bins(g)) {
    const id = group(g, r), s = state(g), c = r[2] || 0;
    if (!groups.has(id)) groups.set(id, { games: new Set(), total: 0, left: 0, done: 0, unknown: 0 });
    const a = groups.get(id); a.games.add(g.name);
    if (s === '불필요') continue;
    if (!c || s === '미확인') { a.unknown += c; continue; }
    const d = s === '완료' ? c : r[3] || 0; a.total += c; a.done += d; a.left += c - d;
  }
  const list = [...groups.keys()].sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }));
  if (st.bucket && !groups.has(st.bucket)) st.bucket = '';
  if (st.bucket) shown = shown.filter(g => bins(g).some(r => group(g, r) === st.bucket));
  const body = list.filter(id => !st.bucket || id === st.bucket).map(id => { const a = groups.get(id); n += a.left; return `<details><summary>${app.esc(id)} · ${a.games.size}개 · 남은 ${a.left}장</summary><p class="meta">작업할 카드 ${a.total}장, 완료 ${a.done}장, 상태 미확인 ${a.unknown}장</p><p>${app.esc([...a.games].join(', '))}</p></details>`; }).join('');
  return `<details class="panel" data-open="sleeve" ${open.sleeve ? 'open' : ''}><summary>슬리브 관리 · 남은 ${n}장</summary><div><div class="flt"><select id="s-sf" data-s="sf" aria-label="슬리브 상태">${opt('', '상태 전체', st.sf)}${STATES.map(x => opt(x, x, st.sf)).join('')}</select><select id="s-by" data-s="by" aria-label="분류 기준">${opt('size', '슬리브 규격별', st.by)}${opt('product', '제품명별', st.by)}${opt('card', '카드 크기별', st.by)}</select><select id="s-bucket" data-s="bucket" aria-label="규격">${opt('', '전체 규격', st.bucket)}${list.map(x => opt(x, x, st.bucket)).join('')}</select></div><p class="meta">남은 장수에는 미작업과 일부 완료만 들어가요.</p>${body}</div></details>`;
}
function book() {
  const a = ledger.map(r => r).filter(r => (st.yr === '?' ? !r.date : String(r.date || '').startsWith(st.yr)) && (!st.mo || String(r.date || '').slice(5, 7) === st.mo)).sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
  const years = [...new Set(ledger.map(r => String(r.date || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  const sums = [...new Set(a.map(r => r.currency))].map(c => money({ currency: c, amount: a.filter(r => r.currency === c).reduce((n, r) => n + (r.amount ?? 0), 0) })).join(' / ');
  return `<details class="panel" data-open="ledger" ${open.ledger ? 'open' : ''}><summary>구매 장부 · ${ledger.length}건</summary><div><div class="flt"><select id="s-yr" data-s="yr" aria-label="연도">${opt('', '전체 연도', st.yr)}${years.map(y => opt(y, y + '년', st.yr)).join('')}${opt('?', '날짜 미상', st.yr)}</select><select id="s-mo" data-s="mo" aria-label="월">${opt('', '전체 월', st.mo)}${Array.from({ length: 12 }, (_, i) => opt(String(i + 1).padStart(2, '0'), i + 1 + '월', st.mo)).join('')}</select><button data-a="record">장부 기록하기</button></div><p><b>${a.length}건 ${app.esc(sums)}</b></p>${a.map(r => `<div class="line"><span>${app.esc([r.date || '날짜 미상', r.name, r.kind, r.store, r.edition].filter(Boolean).join(' · '))}<br><b>${app.esc(money(r))}</b></span><button class="x" data-a="record" data-id="${app.esc(r.id)}">수정</button></div>`).join('')}</div></details>`;
}
function view(q, sort) {
  const me = owner(), tabs = [['base', '본판'], ['exp', '확장'], ['wait', '입고 예정'], ['all', '보유 전체'], ...(me ? [['out', '방출'], ['fund', '펀딩']] : [])];
  shown = app.games.filter(g => match(g, st.f)).filter(g => {
    const x = facts(g), w = +x.weight, gs = x.genres || [];
    return (!q || app.key([g.name, ...(g.alias || []), ...(g.extras || []), g.publicNote].join(' ')).includes(q)) && (!st.g.size || gs.some(n => st.g.has(n))) &&
      (!st.two || x.low === 2 && x.high === 2) && (!st.people || x.low <= +st.people && x.high >= +st.people) && (!st.time || x.long > 0 && x.long <= +st.time) && (!st.level || +st.level === (!w ? 0 : w < 2 ? 1 : w < 3 ? 2 : 3)) && (!me || !st.sf || state(g) === st.sf);
  });
  const rank = g => { const x = facts(g); return sort === 'time' ? x.long || 9999 : sort === 'light' ? +x.weight || 10 : sort === 'heavy' ? -(+x.weight || 0) : sort === 'geek' ? -(+g.geekRating || 0) : 0; };
  shown.sort((a, b) => rank(a) - rank(b) || String(a.name).localeCompare(String(b.name), 'ko'));
  const sl = me && !['out', 'fund'].includes(st.f) ? sleeves() : '';
  return `<div class="flt">${tabs.map(([k, t]) => `<button data-a="sf" data-k="${k}" aria-pressed="${st.f === k}">${t} ${app.games.filter(g => match(g, k)).length}</button>`).join('')}</div>
  <div class="flt"><button data-a="two" aria-pressed="${st.two}">2인 전용</button><select id="s-people" data-s="people" aria-label="인원">${opt('', '인원 전체', st.people)}${Array.from({ length: 12 }, (_, i) => opt(i + 1, i + 1 + '인', st.people)).join('')}</select><select id="s-time" data-s="time" aria-label="시간">${opt('', '시간 전체', st.time)}${[15, 30, 60, 90, 120].map(n => opt(n, n + '분 이내', st.time)).join('')}</select><select id="s-level" data-s="level" aria-label="난이도">${opt('', '난이도 전체', st.level)}${opt(1, '쉬움 (2 미만)', st.level)}${opt(2, '보통 (2~3)', st.level)}${opt(3, '어려움 (3 이상)', st.level)}${opt(0, '난이도 미확인', st.level)}</select><button data-a="pick" ${shown.length ? '' : 'disabled'}>랜덤 추천</button><button class="x" data-a="sreset">초기화</button></div>
  <div class="flt">${GENRES.map(n => `<button data-a="genre" data-k="${n}" aria-pressed="${st.g.has(n)}">${n}</button>`).join('')}</div>
  ${me ? sl + book() + `<p><button class="x" data-a="clip">담기 버튼 만들기</button> <button class="x" data-a="move">예전 책장 옮기기</button></p>` : ''}
  <p class="meta">${shown.length}개${st.f === 'out' ? ' · 판매 금액 합계 ' + app.won(shown.reduce((n, g) => n + (+g.out.amount || 0), 0)) : ''}</p>
  <div class="grid">${shown.map(g => { const x = facts(g); return `<article><button class="open" data-a="detail" data-id="${app.esc(g.id)}">${app.cover(g.name, app.pic(g))}<h3>${app.esc(g.name)}</h3></button><div class="meta">${app.esc([span(x.low, x.high, '명'), span(x.short, x.long, '분'), x.weight ? '난이도 ' + (+x.weight).toFixed(2) : ''].filter(Boolean).join(' · '))}</div><div class="ppl">${(x.genres || []).map(n => `<span>${app.esc(n)}</span>`).join('')}${g.wait ? `<span class="win">입고 예정 ${app.esc(g.eta || '')}</span>` : ''}</div>${g.out ? `<p class="meta">${app.esc([g.out.kind, app.won(g.out.amount || 0), g.out.date || '날짜 미상', g.out.note].filter(Boolean).join(' · '))}</p>` : ''}</article>`; }).join('') || '<p>맞는 게임이 없어요.</p>'}</div>`;
}

const dlg = document.createElement('dialog'); dlg.id = 'shelfd'; dlg.setAttribute('aria-labelledby', 'sh-t');
addEventListener('DOMContentLoaded', () => document.body.append(dlg));
function modal(title, html, wide) { dlg.style.width = `min(${wide ? 860 : 520}px, calc(100vw - 20px))`; dlg.innerHTML = `<h2 id="sh-t">${app.esc(title)}</h2>` + html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; return dlg.querySelector('form'); }
const foot = (extra = '') => `<div class="foot">${extra}<button type="button" data-a="close">취소</button><button class="go">저장</button></div>`;
const find = b => app.games.find(g => g.id === b.dataset.id);
const upd = (id, d) => app.run(() => db.doc('games/' + id).update(d));

function detail(g, random) {
  if (!g) return;
  const x = facts(g), me = owner(), r = rowsOf(g), e = app.esc, ps = app.plays.filter(p => app.game(p) === g).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const life = /^https:\/\/(www\.)?boardlife\.co\.kr\//.test(g.life || '') ? g.life : '', geek = Number.isInteger(g.bgg) ? 'https://boardgamegeek.com/boardgame/' + g.bgg : '';
  modal(g.name, `<p class="meta">${random ? '오늘의 추천 · ' : ''}${g.out ? '방출' : g.wait ? '입고 예정 ' + e(g.eta || '') : g.exp ? '확장판' + (g.parent ? ' · ' + e(g.parent) : '') : g.owned ? '보유 본판' : '안 가진 게임'}</p>
  <div class="det"><div>${app.cover(g.name, app.pic(g))}</div><div>
  <dl>${[['인원', span(x.low, x.high, '명')], ['시간', span(x.short, x.long, '분')], ['난이도', x.weight ? (+x.weight).toFixed(2) : ''], ['긱 평점', g.geekRating ? (+g.geekRating).toFixed(1) : ''], ...(me ? [['내 평점', g.rating ?? ''], ['플레이', ps.length + '판']] : [])].map(([a, b]) => `<div><dt>${a}</dt><dd>${e(b || '미확인')}</dd></div>`).join('')}</dl>
  <div class="ppl">${(x.genres || []).map(n => `<span>${e(n)}</span>`).join('')}</div>
  ${g.extras?.length ? `<p>포함된 확장: ${e(g.extras.join(', '))}</p>` : ''}
  <p>${life ? `<a href="${e(life)}" target="_blank" rel="noopener">보드라이프</a> ` : ''}${geek ? `<a href="${geek}" target="_blank" rel="noopener">보드게임긱</a>` : ''}</p>
  ${me ? `<div class="act"><button class="go" data-a="shplay" data-id="${e(g.id)}">플레이 기록하기</button><button class="x" data-a="shedit" data-id="${e(g.id)}">게임 수정</button>${g.out ? `<button class="x" data-a="release" data-id="${e(g.id)}">방출 수정</button><button class="x" data-a="restore" data-id="${e(g.id)}">보유 복원</button>` : g.owned ? `<button class="x" data-a="release" data-id="${e(g.id)}">방출하기</button>` : ''}</div>` : ''}
  ${r.length ? `<h3>카드 규격 · ${r.reduce((n, c) => n + (c[2] || 0), 0)}장</h3>${r.map(c => `<div class="line"><b>${e(c[0])} × ${e(c[1])} mm</b><span>${e(c[2])}장</span></div>`).join('')}<p class="meta">${me && g.mySizes ? '내가 수정한 규격이에요.' : '카드 크기 기준이라 슬리브 크기와는 달라요. 한국어판은 다를 수 있어요.'} ${e(g.card?.note || '')} ${/^https:\/\//.test(g.card?.url || '') ? `<a href="${e(g.card.url)}" target="_blank" rel="noopener">규격 출처</a>` : ''}</p>` : ''}
  ${!me && g.publicNote ? `<h3>한마디</h3><p>${e(g.publicNote)}</p>` : ''}
  ${me ? `${ps.length ? `<h3>플레이 기록</h3>${ps.slice(0, 10).map(p => `<div class="line"><span>${e([p.date, app.people(p).map(a => a.n + (a.s != null ? ' ' + a.s + '점' : '') + (a.w ? ' 승' : '')).join(', '), p.memo].filter(Boolean).join(' · '))}</span></div>`).join('')}` : ''}
  ${buys(g).length || g.buyPrice != null || g.buyDate || g.buyKind ? `<h3>구매 기록</h3>${buys(g).map(b => `<div class="line"><span>${e([b.date || '날짜 미상', b.store, b.kind, b.edition, b.name].filter(Boolean).join(' · '))}</span><b>${e(money(b))}</b></div>`).join('')}<p class="meta">${e([g.buyKind, g.buyDate, g.buyPrice != null ? app.won(g.buyPrice) : '', g.buyStatus].filter(Boolean).join(' · '))}</p>` : ''}
  <form id="shf"><h3>관리</h3><div>${CHECKS.map((s, i) => `<label class="c"><input type="checkbox" id="sh-c${i}" ${g.checks?.[i] ? 'checked' : ''}>${s}</label>`).join('')}</div>
  <label>슬리브 상태<select id="sh-st">${STATES.map(s => opt(s, s, state(g))).join('')}</select></label>
  <div><label>카드 규격</label><p class="meta">가로, 세로(mm), 전체 장수, 완료 장수 순서예요.</p><div id="sh-rows"></div><button type="button" class="x" id="sh-add">규격 추가</button><p id="sh-left" class="meta"></p></div>
  <label>공통 슬리브 규격과 제품명<input id="sh-brand" maxlength="100" placeholder="56 × 83.5 mm 하드" value="${e(g.brand || '')}"></label>
  <label>공개 한마디 (방문자에게 보여요)<textarea id="sh-pub" rows="2" maxlength="2000">${e(g.publicNote || '')}</textarea></label>
  <label>비공개 메모<textarea id="sh-pri" rows="2" maxlength="3000">${e(g.personal || '')}</textarea></label>${foot()}</form>` : ''}
  ${me ? '' : '<div class="foot"><button data-a="close">닫기</button></div>'}${random ? '<div class="foot"><button data-a="pick">다시 뽑기</button></div>' : ''}</div></div>`, true);
  if (!me) return;
  const $ = app.$, box = $('sh-rows'), sel = $('sh-st'), done = $('sh-c0');
  const add = (v = []) => { const d = document.createElement('div'); d.className = 'sz'; d.innerHTML = ['가로', '세로', '전체', '완료'].map((n, i) => `<input type="number" min="0" step="${i < 2 ? 'any' : 1}" placeholder="${n}" aria-label="${n}" value="${e(v[i] ?? '')}">`).join('') + `<button type="button" aria-label="이 규격 빼기">✕</button><input class="own" maxlength="100" placeholder="이 규격에 쓴 슬리브 (예: 56×83.5 하드)" aria-label="이 규격에 쓴 슬리브" value="${e(v[4] || '')}">`; d.querySelector('button').onclick = () => { d.remove(); sync(); }; box.append(d); };
  const read = () => [...box.children].map(d => { const i = d.querySelectorAll('input'); return [+i[0].value, +i[1].value, +i[2].value, +i[3].value, i[4].value.trim()]; }).filter(a => a.some(Boolean));
  const sync = () => {
    if (sel.value !== '일부 완료') for (const d of box.children) { const i = d.querySelectorAll('input'); i[3].value = sel.value === '완료' ? i[2].value : 0; }
    done.checked = sel.value === '완료'; const a = read(), t = a.reduce((n, c) => n + c[2], 0), k = a.reduce((n, c) => n + c[3], 0);
    $('sh-left').textContent = sel.value === '불필요' ? '슬리브가 필요 없는 게임이에요.' : !t || sel.value === '미확인' ? '남은 장수를 아직 알 수 없어요.' : `남은 장수 ${Math.max(0, t - k)}장`;
  };
  r.forEach(add); if (!r.length) add(); sync();
  $('sh-add').onclick = () => add(); sel.onchange = sync; done.onchange = () => { sel.value = done.checked ? '완료' : '미작업'; sync(); };
  box.oninput = ev => { if (ev.target === ev.target.parentNode.children[3]) sel.value = '일부 완료'; sync(); };
  $('shf').onsubmit = async ev => {
    ev.preventDefault(); const a = read();
    if (a.some(([w, h, n, d]) => !(w > 0 && h > 0 && n > 0 && Number.isInteger(n) && Number.isInteger(d) && d >= 0 && d <= n))) { app.toast('가로, 세로, 전체 장수와 완료 장수를 확인해 주세요.'); return; }
    if (sel.value === '일부 완료' && a.length && a.every(c => c[2] === c[3])) { sel.value = '완료'; sync(); }
    const same = JSON.stringify(a.map(c => c.slice(0, 3))) === JSON.stringify((g.card?.rows || []).map(c => c.slice(0, 3))) && a.every(c => !c[3] && !c[4]);
    if (await upd(g.id, { mySizes: a.length && !same ? a : null, sleeveState: sel.value, brand: $('sh-brand').value.trim(), publicNote: $('sh-pub').value.trim(), personal: $('sh-pri').value.trim(), checks: CHECKS.map((_, i) => $('sh-c' + i).checked) })) { app.close(); app.toast('저장했어요.'); }
  };
}
function release(g) {
  const o = g.out || {}, f = modal('방출 기록 · ' + g.name, `<form><label>방출 방식<select id="r-kind">${['판매', '선물', '기타'].map(k => opt(k, k, o.kind || '판매')).join('')}</select></label><label>받은 금액(원)<input id="r-amt" type="number" min="0" inputmode="numeric" value="${app.esc(o.amount ?? '')}"></label><label>방출일<input id="r-date" type="date" value="${app.esc(o.date || '')}"></label><label>비공개 메모<input id="r-note" maxlength="500" value="${app.esc(o.note || '')}"></label><p class="meta">공개 책장에서 빠지고, 구매 기록과 플레이 기록은 그대로 남아요.</p>${foot()}</form>`), $ = app.$;
  const s = () => { $('r-amt').disabled = $('r-kind').value !== '판매'; if ($('r-amt').disabled) $('r-amt').value = 0; }; $('r-kind').onchange = s; s();
  f.onsubmit = async e => { e.preventDefault(); if (await upd(g.id, { owned: false, wait: false, out: { kind: $('r-kind').value, amount: +$('r-amt').value || 0, date: $('r-date').value, note: $('r-note').value.trim() } })) { app.close(); app.toast('방출로 기록했어요.'); } };
}
function record(r = {}) {
  const $ = app.$, e = app.esc, f = modal(r.id ? '장부 수정' : '장부 기록', `<form><label>게임 이름이나 세트 이름<input id="l-name" list="gl" required maxlength="200" value="${e(r.name || '')}"></label><label class="h">날짜<input id="l-date" type="date" value="${e(r.date || '')}"></label><label class="h">종류<select id="l-kind">${LKINDS.map(k => opt(k, k, r.kind || '신품')).join('')}</select></label><label class="h">금액<input id="l-amt" type="number" min="0" step="0.01" inputmode="decimal" value="${e(r.amount == null ? '' : Math.abs(r.amount))}"></label><label class="h">통화<select id="l-cur">${['KRW', 'EUR', 'USD', 'JPY'].map(k => opt(k, k, r.currency || 'KRW')).join('')}</select></label><label>산 곳<input id="l-store" maxlength="100" value="${e(r.store || '')}"></label><p class="meta">판매로 고르면 합계에서 빼요.</p>${foot(r.id ? `<button type="button" class="x" id="l-del">삭제</button>` : '')}</form>`);
  if (r.id) $('l-del').onclick = async () => { if (await app.run(() => db.doc('ledger/' + r.id).delete())) { app.close(); const { id, ...b } = r; app.toast('장부 기록을 지웠어요.', () => db.doc('ledger/' + id).set(b)); } };
  f.onsubmit = async ev => {
    ev.preventDefault(); const { id, ...old } = r, name = $('l-name').value.trim(), kind = $('l-kind').value, a = app.num($('l-amt').value);
    const d = { ...old, name, date: $('l-date').value, kind, currency: $('l-cur').value, store: $('l-store').value.trim(), amount: a == null ? null : (kind === '판매' ? -1 : 1) * a }; if (name !== r.name) delete d.games;
    if (await app.run(() => id ? db.doc('ledger/' + id).set(d) : db.collection('ledger').add(d))) { app.close(); app.toast('저장했어요.'); }
  };
}

// 예전 책장(여름쮸 보드게임)의 자료를 이 사이트 형식으로 바꿔 합치기
async function migrate(src) {
  const base = await (await fetch('shelf.json')).json(), byId = new Map(base.map(b => [b.id, b])), all = src?.all || base, now = await freshCol('games');
  const mine = Object.entries(now), ids = {}, rows = [];
  for (const g of all) {
    const b = byId.get(g.id) || {}, hit = mine.find(([, d]) => d.sid === g.id) || mine.find(([, d]) => app.key(d.name) === app.key(g.name)), id = hit?.[0] || 'sh-' + String(g.id).replace(/[^\w-]/g, ''), old = hit?.[1] || {};
    const n = v => v == null || v === '' || isNaN(v) ? null : +v, d = { ...old, sid: g.id, name: old.name || g.name, exp: g.type === 'expansion', parent: g.parent || '', extras: g.extras || [], genres: (g.genres || []).filter(x => GENRES.includes(x)), low: n(g.low), high: n(g.high), short: n(g.short), long: n(g.long), players: span(n(g.low), n(g.high), '명'), time: span(n(g.short), n(g.long), '분'), weight: n(g.weight), geekRating: n(g.rating), bgg: +(/boardgame(?:expansion)?\/(\d+)/.exec(g.bgg || '')?.[1] || 0) || null, life: g.life || '', wait: !!g.wait && !g.out, eta: g.eta || '', owned: !g.wait && !g.out, publicNote: [g.promoNote, g.publicNote].filter(Boolean).join('\n'), pri: old.pri || 2, at: old.at || Date.now() };
    const c = b.cover || (/^https:\/\//.test(g.cover || '') ? g.cover : /^\/boxes\//.test(g.cover || '') ? 'https://board-jju.chuyeowon.chatgpt.site' + g.cover : ''); if (c) d.cover = c;
    if (b.card) d.card = b.card; if (b.alias) d.alias = b.alias;
    if (src?.all) Object.assign(d, { out: g.out || null, mySizes: g.mySizes || null, sleeveState: g.sleeveState || '', brand: g.brand || '', personal: g.personal || '', checks: g.checks || [], buyPrice: n(g.price), buyDate: g.date || '', buyKind: g.kind || '', buyStatus: g.status || '' });
    else if (old.out) { d.out = old.out; d.owned = d.wait = false; }
    ids[g.id] = id; rows.push({ col: 'games', id, data: d });
  }
  const names = g => [g.name, ...(byId.get(g.id)?.alias || [])], cl = s => String(s).replace(/[\s:·]/g, '');
  const book = (src?.ledger || []).map(({ id, ...r }) => ({ col: 'ledger', id: String(id).replace(/[^\w-]/g, ''), data: { ...r, name: String(r.name || ''), date: r.date || '', currency: r.currency || 'KRW', amount: r.amount ?? null, games: all.filter(g => String(r.name).split(' + ').some(m => names(g).some(a => cl(a) === cl(m))) || (['v120', 'v121', 'v125', 'v126'].includes(g.id) && r.name === '탁상탐정단 4종 세트') || (g.id === 'v127' && r.name === '버건디의 성 SE (납부액)') || (g.id === 'b18' && String(r.name).startsWith('디텍티브 +')) || (g.id === 'b52' && String(r.name).startsWith('아르낙 본판 +'))).map(g => ids[g.id]) } }));
  if (book.length) await bulkPut(book);
  await bulkPut(rows);
  return [rows.length, book.length];
}
const SNIP = `(()=>{if(!key)return alert('먼저 관리자 모드로 들어가 주세요');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({all:data,ledger})]));a.download='책장-전체.json';a.click()})()`;
function move() {
  const $ = app.$;
  modal('예전 책장 옮기기', `<form><p>슬리브, 방출, 구매 장부까지 옮기려면 PC 크롬에서 파일을 하나 받아야 해요.</p><p>1. <a href="https://board-jju.chuyeowon.chatgpt.site/" target="_blank" rel="noopener">예전 책장</a>에서 관리자 모드로 들어가요.
2. F12를 누르고 Console(콘솔) 탭을 열어요.
3. 아래 코드를 복사해 붙여넣고 Enter를 눌러요. 그러면 책장-전체.json이 받아져요.</p><button type="button" id="m-copy">코드 복사</button><textarea id="m-code" readonly rows="4" aria-label="코드"></textarea><label>4. 받은 파일 고르기<input type="file" id="m-file" accept=".json"></label><p id="m-msg" role="status"></p><div class="foot"><button type="button" class="x" id="m-pub">공개 정보만 옮기기</button><button type="button" data-a="close">닫기</button></div></form>`);
  $('m-code').value = SNIP; $('m-copy').onclick = () => navigator.clipboard.writeText(SNIP).then(() => app.toast('복사했어요.'), () => $('m-code').select());
  let busy = false;
  const go = async src => { if (busy) return; busy = true; $('m-msg').textContent = '옮기는 중…'; try { const [a, b] = await migrate(src); $('m-msg').textContent = `게임 ${a}개${b ? `, 장부 ${b}건` : ''}을 옮겼어요.`; } catch (e) { $('m-msg').textContent = e?.code === 'invalid_argument' ? 'Supabase에서 새 setup.sql을 다시 실행한 뒤 해 주세요.' : '옮기지 못했어요. 잠시 후 다시 해 주세요.'; } finally { busy = false; } };
  $('m-pub').onclick = () => go(null);
  $('m-file').onchange = async e => { let d; try { d = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(d.all) || !Array.isArray(d.ledger)) throw 0; } catch { $('m-msg').textContent = '책장-전체.json 파일이 맞는지 확인해 주세요.'; return; } go(d); };
}

const F = [['parent', '관련 본판 (확장일 때)', 'text', 'w2'], ['eta', '입고 예정일', 'date'], ['weight', '난이도(1~5)', 'number'], ['geekRating', '긱 평점', 'number'], ['bgg', '긱 번호나 주소', 'text'], ['life', '보드라이프 번호나 주소', 'text', 'w2'], ['buyPrice', '산 가격(원, 비공개)', 'number'], ['buyDate', '산 날짜(비공개)', 'date'], ['buyStatus', '펀딩 상태나 메모(비공개)', 'text', 'w2']];
// 보드라이프나 긱의 게임 페이지에서 누르면, 보고 있는 게임의 이름·표지·정보를 이 사이트로 가져오는 북마크
const CLIP = `(()=>{const m=p=>document.querySelector('meta[property="'+p+'"]')?.content||'',b=document.body.innerText,g=window.GEEK?.geekitemPreload?.item,q=r=>b.match(r)||[],d={t:g?.name||m('og:title')||document.title,i:g?.imageurl||m('og:image'),u:location.href};let x;if(g){d.l=g.minplayers;d.h=g.maxplayers;d.s=g.minplaytime;d.e=g.maxplaytime;d.w=g.polls?.boardgameweight?.averageweight;d.r=g.stats?.average}else{x=q(/(\\d+)\\s*(?:[-~]\\s*(\\d+)\\s*)?(?:명|인)/);d.l=x[1];d.h=x[2]||x[1];x=q(/(\\d+)\\s*(?:[-~]\\s*(\\d+)\\s*)?분/);d.s=x[1];d.e=x[2]||x[1];d.w=q(/난이도[^\\d]{0,12}([1-5]\\.\\d+)/)[1]}const u='SITE'+'#clip='+encodeURIComponent(JSON.stringify(d));open(u)||(location.href=u)})()`;
function clipHelp() {
  app.close();
  modal('담기 버튼 만들기', `<form><p>보드라이프나 긱에서 게임 페이지를 보다가 누르면, 이름과 표지, 인원, 시간을 이 사이트로 담아 와요. 처음 한 번만 만들면 돼요. PC 크롬 기준이에요.</p><p>1. Ctrl+Shift+B를 눌러 북마크바를 켜요.
2. 아래 노란 버튼을 북마크바로 끌어다 놓아요.
3. 게임 페이지에서 그 북마크를 눌러요.</p><p><a id="c-link" style="display:inline-block;background:var(--sun);color:#2c1517;font-weight:700;padding:10px 18px;border-radius:12px;text-decoration:none">여름쮸에 담기</a></p><div class="foot"><button type="button" data-a="close">닫기</button></div></form>`);
  const a = app.$('c-link'); a.href = 'javascript:' + encodeURIComponent(CLIP.replace('SITE', location.href.split('#')[0])); a.onclick = e => { e.preventDefault(); app.toast('누르지 말고 북마크바로 끌어다 놓아 주세요.'); };
}
// 보드라이프 제목 "이름(영어 이름) 보드게임 정보"에서 이름과 영어 이름만 남겨요
function tidy(t) {
  t = t.replace(/\s*보드게임 정보\s*$/, '').trim(); const m = /^(.*?[^\s(])\s*\(([^가-힣]*[A-Za-z][^가-힣]*)\)$/.exec(t);
  return m && /[가-힣]/.test(m[1]) ? [m[1].slice(0, 100), m[2].trim()] : [t.slice(0, 100), ''];
}
// 예전 담기 버튼으로 "보드게임 정보"까지 이름에 들어간 게임을 한 번 고쳐요
let fixed = false;
async function fixNames() {
  if (fixed || !owner()) return; fixed = true;
  for (const g of app.games.filter(g => /\s보드게임 정보\s*$/.test(g.name || ''))) {
    const [name, en] = tidy(g.name); if (!name || app.games.some(x => x.id !== g.id && app.key(x.name) === app.key(name))) continue;
    await db.doc('games/' + g.id).update({ name, alias: [...new Set([...(g.alias || []), ...(en ? [en] : [])])] }).catch(() => {});
  }
}
function clip() {
  if (!location.hash.startsWith('#clip=') || !owner()) return;
  let d; try { d = JSON.parse(decodeURIComponent(location.hash.slice(6))); } catch { d = null; }
  history.replaceState(null, '', '#shelf'); if (!d || typeof d !== 'object') return;
  const s = v => typeof v === 'string' ? v.trim() : '', n = v => +v > 0 && +v < 10000 ? Math.round(+v * 100) / 100 : null, i = v => n(v) && Math.round(n(v)), u = s(d.u);
  const life = /^https:\/\/(?:www\.)?boardlife\.co\.kr\/game\/(\d+)/.exec(u)?.[1], geek = +(/^https:\/\/(?:www\.)?boardgamegeek\.com\/boardgame(?:expansion)?\/(\d+)/.exec(u)?.[1] || 0) || null;
  if (!life && !geek) { app.toast('보드라이프나 긱의 게임 페이지에서 눌러 주세요.'); return; }
  const full = s(d.t).split(/\s+[|·–-]\s+/).filter(x => !/보드라이프|boardlife|boardgamegeek|^board game$/i.test(x)).join(' - ').slice(0, 150), [name, en] = tidy(full);
  const g = app.games.find(x => life && new RegExp('/game/' + life + '(?!\\d)').test(x.life || '') || geek && x.bgg === geek) || app.games.find(x => [x.name, ...(x.alias || [])].some(y => [name, en, full].some(n => n && app.key(y) === app.key(n))));
  const got = { low: i(d.l), high: i(d.h), short: i(d.s), long: i(d.e), weight: d.w >= 1 && d.w <= 5 ? n(d.w) : null, geekRating: d.r > 0 && d.r <= 10 ? n(d.r) : null, life: life ? 'https://boardlife.co.kr/game/' + life : '', bgg: geek };
  const base = g ? { ...g, ...own(g)} : { name }; for (const k in got) if (base[k] == null || base[k] === '') base[k] = got[k];
  if (/^https:\/\//.test(s(d.i))) base.cover = s(d.i);
  app.close(); app.openGame(g?.id || null, base); app.toast(g ? '있던 게임에 담아 왔어요. 확인하고 저장해 주세요.' : '담아 왔어요. 보유나 위시를 고르고 저장해 주세요.');
}
window.Shelf = {
  clip, fixNames,
  view,
  start(d) { db = d; db.collection('ledger').onSnapshot(s => { ledger = s.docs.map(x => ({ ...x.data(), id: x.id })); app.view(); }, () => {}); },
  fields: `<div class="w2"><label class="c"><input type="checkbox" id="g-exp" name="exp">확장판</label><label class="c"><input type="checkbox" id="g-wait" name="wait">입고 예정</label></div><div class="w2">${GENRES.map((n, i) => `<label class="c"><input type="checkbox" id="g-gn${i}" name="gn${i}">${n}</label>`).join('')}</div>` + F.map(([n, t, k, c = '']) => `<label class="${c}">${t}<input id="g-${n}" name="${n}" type="${k}" ${k === 'number' ? 'min="0" step="any"' : k === 'text' ? 'maxlength="300"' : ''}></label>`).join('') + `<label>산 방법(비공개)<select id="g-buyKind" name="buyKind"><option value="">선택 안 함</option>${KINDS.map(k => `<option>${k}</option>`).join('')}</select></label>`,
  toForm: g => { const { genres, weight, ...n } = own(g); return { ...n, ...Object.fromEntries(GENRES.map((x, i) => ['gn' + i, g.genres?.includes(x)])) }; },
  fromForm(v) {
    const n = app.num, o = { exp: v.exp, wait: v.wait, parent: v.parent.trim(), eta: v.eta, genres: GENRES.filter((_, i) => v['gn' + i]), cover: v.cover.trim(), buyDate: v.buyDate, buyKind: v.buyKind, buyStatus: v.buyStatus.trim() };
    for (const k of ['low', 'high', 'short', 'long', 'weight', 'geekRating', 'buyPrice']) o[k] = n(v[k]);
    if (o.low && o.high && o.low > o.high || o.short && o.long && o.short > o.long) throw Error('최소와 최대가 바뀌었는지 확인해 주세요.');
    if (o.cover && !/^(https:\/\/|covers\/[\w-]+\.webp$)/.test(o.cover)) throw Error('표지 주소는 https:// 로 시작해야 해요.');
    const b = v.bgg.trim(), l = v.life.trim(); o.bgg = b ? +(/^\d+$/.test(b) ? b : /boardgame(?:expansion)?\/(\d+)/.exec(b)?.[1] || 0) || null : null;
    if (b && !o.bgg) throw Error('긱 번호나 게임 주소를 확인해 주세요.');
    o.life = /^\d+$/.test(l) ? 'https://boardlife.co.kr/game/' + l : l; if (o.life && !/^https:\/\/(www\.)?boardlife\.co\.kr\/game\/\d+/.test(o.life)) throw Error('보드라이프 번호나 게임 주소를 확인해 주세요.');
    o.players = span(o.low || o.high, o.high, '명'); o.time = span(o.short || o.long, o.long, '분'); return o;
  },
  actions: {
    sf: b => { st.f = b.dataset.k; st.bucket = ''; app.view(); }, two: () => { st.two = !st.two; st.people = ''; app.view(); }, genre: b => { const k = b.dataset.k; st.g.has(k) ? st.g.delete(k) : st.g.add(k); app.view(); },
    sreset: () => { Object.assign(st, { two: false, people: '', time: '', level: '', sf: '', bucket: '' }); st.g.clear(); app.$('q').value = ''; app.view(); },
    pick: () => detail(shown[Math.floor(Math.random() * shown.length)], true), detail: b => detail(find(b)), clip: clipHelp, release: b => release(find(b)), record: b => record(ledger.find(r => r.id === b.dataset.id)), move,
    restore: async b => { const g = find(b), out = g.out; if (await upd(g.id, { out: null, owned: true })) { app.close(); app.toast('보유 게임으로 되돌렸어요.', () => db.doc('games/' + g.id).update({ out, owned: false })); } },
    shplay: b => { const g = find(b); app.close(); app.newplay({ name: g.name, rating: g.rating }); }, shedit: b => { const g = find(b); app.close(); app.openGame(g.id, g); },
  },
};
document.addEventListener('change', e => { const k = e.target.dataset?.s; if (!k) return; st[k] = e.target.value; if (k === 'by') st.bucket = ''; if (k === 'people') st.two = false; const id = e.target.id; app.view(); app.$(id)?.focus({ preventScroll: true }); });
document.addEventListener('toggle', e => { const k = e.target.dataset?.open; if (k) open[k] = e.target.open; }, true);
}
