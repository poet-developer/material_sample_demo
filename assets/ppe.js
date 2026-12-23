/* 보호구 조회 페이지 — 데이터: assets/ppe-data.js (demo/scripts/build_ppe_data.py 로 생성) */
(() => {
  'use strict';
  const D = window.PPE_DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lines = s => esc(s).replace(/\n/g, '<br>');
  const fmt = n => n.toLocaleString('ko-KR');
  if (!D) {
    $('#main').insertAdjacentHTML('afterbegin', '<p class="osh-note osh-note--error" role="alert">데이터 파일(assets/ppe-data.js)을 읽을 수 없습니다. 파일이 함께 배포되었는지 확인해 주세요.</p>');
    return;
  }

  const STATUS = ['WORN', 'NOT_WORN'];
  const ST = {
    WORN: { ko: '착용', def: '보호구를 착용한 것이 보이는 이미지입니다. 데모에서는 올바름(0)과 부적절(1)을 나누지 않습니다.', mask: '보호구 자체 (PPE)', caution: '본 구축 때 다시 보고 올바름과 부적절로 나눕니다.' },
    NOT_WORN: { ko: '미착용', def: '써야 할 보호구를 착용하지 않은 이미지입니다. 4단계 기준의 미착용(2)과 같습니다.', mask: '보호구가 있어야 할 맨 부위 (BODY_REGION)', caution: '그 작업에 필요 없는 보호구는 미착용으로 표시하지 않습니다.' },
  };
  const LIGHT = ['밝은 주광', '따뜻한 저녁 햇빛', '푸른 주광', '흐린 날 확산광', '강한 한낮 햇빛', '밝은 연무 · 부드러운 햇빛', '차가운 백색 LED', '호박색 조명', '청록 색조 조명', '분홍 색조 조명'];
  const DL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14"/></svg>';
  const PAGE = 24;

  const codes = D.codes;
  const byCode = Object.fromEntries(codes.map(c => [c.code, c]));
  const partKo = Object.fromEntries(D.parts.map(p => [p.code, p.ko]));
  const folderOf = code => Object.keys(D.folders).find(f => D.folders[f].includes(code)) || '';
  const setsIn = (folder, st) => (st === 'all' ? STATUS : [st]).flatMap(s => ((D.sets[folder] || {})[s] || []).map(x => ({ ...x, st: s })));
  const count = (code, st = 'all') => setsIn(folderOf(code), st).length;
  const images = list => list.reduce((a, s) => a + s.v.length, 0);
  const sharedWith = code => (D.folders[folderOf(code)] || []).filter(c => c !== code);
  const thumb = (s, f) => `demo/thumbs_ppe/${s.folder}/${s.d}/${f}`;
  const allSets = Object.keys(D.folders).flatMap(f => setsIn(f, 'all'));
  const name = code => `${code} ${esc(byCode[code].ko)}`;

  const params = new URLSearchParams(location.search);
  const state = {
    code: byCode[params.get('code')] ? params.get('code') : '01',
    status: STATUS.includes(params.get('status')) ? params.get('status') : 'all',
    shown: PAGE, query: '', part: '',
  };
  function syncUrl() {
    try {
      const p = new URLSearchParams({ code: state.code });
      if (state.status !== 'all') p.set('status', state.status);
      history.replaceState(null, '', `?${p}${location.hash}`);
    } catch (_) { /* file:// 에서 막히면 무시 */ }
  }

  /* ── 규모 ───────────────────────────── */
  $('#stat-codes').textContent = codes.length;
  $('#stat-parts').textContent = D.parts.length;
  $('#stat-sets').textContent = fmt(allSets.length);
  $('#stat-images').textContent = fmt(images(allSets));

  /* ── 통계 ───────────────────────────── */
  const kindOf = c => !folderOf(c.code) ? 'none' : sharedWith(c.code).length ? 'shared' : 'own';
  const KIND = { own: ['#003876', '번호별 이미지 있음'], shared: ['#6a9bd8', '다른 번호와 이미지 공유'], none: ['#b9c5d6', '이미지 준비 전'] };
  const num = k => codes.filter(c => kindOf(c) === k).length;
  $('#cov-done').textContent = codes.length - num('none');
  $('#cov-sub').innerHTML = `이미지를 볼 수 있는 보호구 · 준비 전 <b>${num('none')}종</b>`;
  $('#ppe-grid').innerHTML = codes.map(c => {
    const k = kindOf(c), n = count(c.code);
    const tip = `<b>${name(c.code)}</b><br>${esc(partKo[c.part])}<br>${KIND[k][1]}${n ? ` · ${n}세트` : ''}`;
    return `<button type="button" class="ppe-cell" style="--c:${KIND[k][0]}" data-kind="${k}" data-goto="${c.code}" data-tip="${esc(tip)}" aria-label="${name(c.code)}, ${KIND[k][1]}"><b>${c.code}</b><span>${esc(c.ko)}</span></button>`;
  }).join('');
  $('#cov-legend').innerHTML = Object.entries(KIND).map(([k, [c, l]]) => `<li><span class="sw" style="--c:${c}"></span>${l} <b>${num(k)}</b></li>`).join('');

  const rows = D.parts.map(p => {
    const folders = Object.keys(D.folders).filter(f => byCode[D.folders[f][0]].part === p.code);
    const n = st => folders.reduce((a, f) => a + setsIn(f, st).length, 0);
    return { ...p, kinds: codes.filter(c => c.part === p.code).length, w: n('WORN'), nw: n('NOT_WORN'), img: folders.reduce((a, f) => a + images(setsIn(f, 'all')), 0) };
  });
  const max = Math.max(...rows.map(r => r.w + r.nw));
  $('#part-bars').innerHTML = rows.map(r => `
    <button type="button" class="hbar" data-part="${r.code}" data-tip="${esc(`<b>${esc(r.ko)}</b><br>보호구 ${r.kinds}종<br>착용 ${r.w}세트 · 미착용 ${r.nw}세트 · 합성 ${r.img}장`)}">
      <span class="hl">${esc(r.ko)}</span>
      <span class="ht"><span class="hf" style="--w:${r.w / max * 76}%;--c:#1769c2;border-radius:0"></span><span class="hf" style="--w:${r.nw / max * 76}%;--c:#e0a13a;margin-left:-6px"></span><span class="hv">${r.w + r.nw}세트</span></span>
    </button>`).join('');
  $('#part-table').innerHTML = `<thead><tr><th scope="col">보호 부위</th><th scope="col">보호구</th><th scope="col">착용</th><th scope="col">미착용</th><th scope="col">합성 이미지</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.ko)}</td><td>${r.kinds}종</td><td>${r.w}</td><td>${r.nw}</td><td>${fmt(r.img)}</td></tr>`).join('')}</tbody>`;
  $('#stats').addEventListener('click', e => {
    const b = e.target.closest('[data-goto], [data-part]');
    if (!b) return;
    state.query = ''; $('#code-search').value = '';
    if (b.dataset.goto) { state.part = ''; state.code = b.dataset.goto; state.status = 'all'; state.shown = PAGE; } else state.part = b.dataset.part;
    $('#part-filter').value = state.part;
    renderAll();
    $('#browse').scrollIntoView({ block: 'start' });
  });

  /* ── 착용 상태 카드 ─────────────────── */
  $('#status-cards').innerHTML = STATUS.map(st => {
    const all = Object.keys(D.folders).flatMap(f => setsIn(f, st).slice(0, 1).map(s => ({ ...s, folder: f })));
    const total = allSets.filter(s => s.st === st);
    return `<article class="osh-card level-card">
      <div class="thumb status-thumb">${all.map(s => `<img src="${thumb(s, s.v[0].f)}" alt="${esc(partKo[byCode[D.folders[s.folder][0]].part])} ${ST[st].ko} 예시" loading="lazy">`).join('')}</div>
      <div class="body">
        <span class="lv-tag">${st}</span>
        <h3>${ST[st].ko}</h3>
        <p>${ST[st].def}</p>
        <p class="eval">마스크 대상 · <b>${ST[st].mask}</b></p>
        <p class="caution"><strong>작업 주의</strong> · ${ST[st].caution}</p>
        <p class="count">${fmt(total.length)}세트 · 합성 ${fmt(images(total))}장</p>
        <a class="osh-link" href="#browse" data-go-status="${st}">${ST[st].ko} 이미지 보기</a>
      </div>
    </article>`;
  }).join('');
  $('#status-cards').addEventListener('click', e => {
    const a = e.target.closest('[data-go-status]');
    if (a) { state.status = a.dataset.goStatus; state.shown = PAGE; renderAll(); }
  });

  /* ── 보호구 목록 ────────────────────── */
  $('#part-filter').insertAdjacentHTML('beforeend', D.parts.map(p => `<option value="${p.code}">${esc(p.ko)}</option>`).join(''));
  function renderCodeList() {
    const q = state.query.trim().toLowerCase();
    const list = codes.filter(c => (!state.part || c.part === state.part) &&
      (!q || [c.code, c.ko, c.en, partKo[c.part], c.work, ...c.subs.map(s => s.ko)].some(s => s.toLowerCase().includes(q))));
    $('#code-count').textContent = list.length === codes.length ? `보호구 ${codes.length}종` : `${codes.length}종 중 ${list.length}종 표시`;
    $('#code-list').innerHTML = !list.length ? '<p class="code-empty">일치하는 보호구가 없습니다. 검색어나 보호 부위를 바꿔 주세요.</p>'
      : D.parts.filter(p => list.some(c => c.part === p.code)).map(p => `
        <div class="code-group" role="group" aria-label="${esc(p.ko)}">
          <h3>${esc(p.ko)}</h3>
          ${list.filter(c => c.part === p.code).map(c => `
            <button type="button" class="code-item" data-code="${c.code}" aria-current="${c.code === state.code}">
              <span class="c">${c.code}</span><span class="n">${esc(c.ko)}</span><span class="k">${count(c.code) || '준비 전'}</span>
            </button>`).join('')}
        </div>`).join('');
  }
  $('#code-search').addEventListener('input', e => { state.query = e.target.value; renderCodeList(); });
  $('#part-filter').addEventListener('change', e => { state.part = e.target.value; renderCodeList(); });
  function selectCode(code, scroll) {
    state.code = code; state.shown = PAGE;
    renderAll();
    if (scroll) $('#code-detail').scrollIntoView({ block: 'start' });
  }
  $('#code-list').addEventListener('click', e => {
    const b = e.target.closest('[data-code]');
    if (b) selectCode(b.dataset.code, matchMedia('(max-width: 850px)').matches);
  });

  /* ── 상세 ───────────────────────────── */
  function renderDetail() {
    const c = byCode[state.code];
    const sibs = codes.filter(x => x.part === c.part && x !== c);
    $('#code-detail').innerHTML = `
      <div class="detail-top">
        <span class="detail-code">${c.code}</span><span class="osh-badge">${esc(partKo[c.part])}</span>
        ${c.cert && c.cert !== '—' ? `<span class="osh-badge">${esc(c.cert)}</span>` : ''}
      </div>
      <h3>${esc(c.ko)}</h3>
      <p class="en" lang="en">${esc(c.en)}</p>
      <div class="def-grid">
        <div class="def-box"><h4>쉬운 설명</h4><p>${lines(c.easy)}</p></div>
        <div class="def-box"><h4>이런 작업에서 쓴다</h4><p>${lines(c.work)}</p></div>
        <div class="def-box def-wide"><h4>한국 공식 근거 · ${esc(c.kind)}</h4><p>${lines(c.def)}</p><p class="def-src">출처: ${lines(c.src)}</p></div>
      </div>
      <dl class="kv ppe-kv"><dt>근거 조문</dt><dd>안전보건규칙 ${lines(c.law)}</dd></dl>
      ${c.subs.length ? `<div class="osh-table-scroll ppe-subs"><table class="osh-table"><thead><tr><th scope="col">세부 유형</th><th scope="col">코드</th><th scope="col">사진에서 이렇게 보이면</th></tr></thead><tbody>${c.subs.map(s => `<tr><td>${esc(s.ko)}</td><td><code>${esc(s.code)}</code></td><td>${esc(s.look) || '–'}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <details class="table-view"><summary>함께 볼 한국 근거와 해외 기준(참고)</summary>
        ${c.more ? `<p class="osh-help">${lines(c.more)}</p>` : ''}
        ${c.fdef ? `<div class="def-box ppe-foreign"><h4>해외 기준 · ${lines(c.fsrc)}</h4><p lang="en">${lines(c.fdef)}</p>${c.fnote ? `<p class="def-src">${lines(c.fnote)}</p>` : ''}</div>` : ''}
      </details>
      ${sibs.length ? `<div class="related"><span>같은 부위 보호구</span>${sibs.map(x => `<button type="button" class="chip" data-jump="${x.code}">${name(x.code)}</button>`).join('')}</div>` : ''}`;
  }
  $('#code-detail').addEventListener('click', e => {
    const b = e.target.closest('[data-jump]');
    if (b) selectCode(b.dataset.jump, true);
  });

  /* ── 갤러리 ─────────────────────────── */
  const current = () => { const folder = folderOf(state.code); return setsIn(folder, state.status).map(s => ({ ...s, folder })); };
  function renderTabs() {
    $('#status-tabs').innerHTML = [['all', '전체'], ...STATUS.map(s => [s, ST[s].ko])].map(([k, l]) =>
      `<button type="button" class="level-tab" data-status="${k}" aria-pressed="${state.status === k}">${l}<small>${count(state.code, k)}</small></button>`).join('');
  }
  $('#status-tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-status]');
    if (!b) return;
    state.status = b.dataset.status; state.shown = PAGE;
    renderTabs(); renderGallery(); syncUrl();
    $(`#status-tabs [data-status="${state.status}"]`).focus({ preventScroll: true });
  });
  function renderGallery() {
    const c = byCode[state.code], all = current(), vis = all.slice(0, state.shown), shared = sharedWith(c.code);
    $('#status-note').hidden = !all.length;
    $('#status-note').innerHTML = (state.status === 'all' ? '착용과 미착용을 함께 보여 줍니다. 한 카드는 원본 이미지 1장에서 만든 합성 이미지 3장입니다.' : `<strong>${ST[state.status].ko}</strong> · ${ST[state.status].def}`)
      + (shared.length ? `<br><strong>세부 판정 전</strong> · 이 이미지는 ${esc(partKo[c.part])} 단위로 모은 것이라 ${[c.code, ...shared].sort().map(name).join(', ')}에 똑같이 표시됩니다.` : '');
    $('#gallery-status').textContent = all.length ? `${c.code} ${c.ko} · ${fmt(all.length)}세트 중 ${fmt(vis.length)}세트 표시 (합성 ${fmt(images(all))}장)` : '';
    $('#gallery').innerHTML = !all.length ? `<p class="gallery-empty">${name(c.code)}의 합성 이미지는 아직 준비되지 않았습니다. 위의 정의와 근거 조문을 참고해 주세요.</p>`
      : vis.map((s, i) => `<article class="set-card">
        <button type="button" class="set-main ppe-main" data-open="${i}" data-v="0" aria-label="${s.id} 합성 1 크게 보기">
          <img src="${thumb(s, s.v[0].f)}" alt="${esc(partKo[c.part])} ${ST[s.st].ko} 합성 이미지 ${s.id}" loading="lazy"><span class="lv ${s.st}">${ST[s.st].ko}</span>
        </button>
        <div class="set-variants">${s.v.map((v, j) => `<button type="button" data-open="${i}" data-v="${j}" aria-label="${s.id} 합성 ${j + 1} 크게 보기"><img src="${thumb(s, v.f)}" alt="" loading="lazy"></button>`).join('')}</div>
        <div class="set-meta"><span class="id">${s.id}</span><span class="st">마스크 · 가상</span></div>
      </article>`).join('');
    const left = all.length - vis.length;
    $('#gallery-more').innerHTML = left > 0 ? `<button type="button" class="osh-button osh-button--secondary" id="more-btn">${Math.min(PAGE, left)}세트 더 보기 (남은 ${left}세트)</button>` : '';
  }
  $('#gallery-more').addEventListener('click', e => {
    if (e.target.id !== 'more-btn') return;
    const first = state.shown;
    state.shown += PAGE; renderGallery();
    $(`#gallery [data-open="${first}"]`)?.focus({ preventScroll: true });
  });
  $('#gallery').addEventListener('click', e => {
    const b = e.target.closest('[data-open]');
    if (b) openViewer(+b.dataset.open, +b.dataset.v, b);
  });

  /* ── 가상 다운로드 ──────────────────── */
  const dlItem = (tag, title, path, desc) => `<li class="dl-item"><span class="dl-ico" aria-hidden="true">${tag}</span><div><div class="t">${title}</div><div class="p">${esc(path)}</div></div>
    <a class="dl-link" href="${esc(path)}" data-virtual="${esc(path)}" data-desc="${esc(desc)}">${DL_ICON}내려받기</a></li>`;
  function renderDownload() {
    const c = byCode[state.code];
    $('#code-download').innerHTML = `
      <div class="head"><div><h3 class="osh-card-title" id="dl-title">${name(c.code)} · 마스킹 작업물 내려받기</h3>
        <p class="osh-help">보호구 하나당 파일이 하나씩 만들어지고, 객체 번호(O1, O2 …)로 구분합니다.</p></div><span class="virtual">DEMO · 가상 링크</span></div>
      <ul class="dl-list">
        ${dlItem('MASK', 'Binary Mask 묶음', `PPE_Gold_Dataset/${c.code}/masks/`, '착용은 보호구를, 미착용은 보호구가 있어야 할 맨 부위를 칠한 마스크입니다.')}
        ${dlItem('RGBA', '배경을 지운 이미지 묶음', `PPE_Gold_Dataset/${c.code}/rgba/`, 'Alpha 채널이 Binary Mask와 일치하는 투명 배경 이미지입니다.')}
        ${dlItem('CSV', `annotations.csv · ${c.code} 행만`, `PPE_Gold_Dataset/annotations_${c.code}.csv`, `보호구 1개당 1행, ${D.fields.length}개 항목의 UTF-8 CSV입니다.`)}
      </ul>`;
  }
  const dlg = $('#dl-dialog');
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-virtual]');
    if (!a) return;
    e.preventDefault();
    $('#dl-dialog-path').textContent = a.dataset.virtual;
    $('#dl-dialog-desc').textContent = a.dataset.desc || '';
    dlg.showModal();
  });
  $('#dl-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  /* ── 크게 보기 ──────────────────────── */
  const viewer = $('#viewer');
  let flat = [], pos = 0, opener = null;
  function openViewer(i, j, from) {
    flat = current().flatMap((s, si) => s.v.map((v, vj) => ({ s, v, i: si, j: vj })));
    pos = flat.findIndex(x => x.i === i && x.j === j); opener = from;
    renderViewer(); viewer.showModal();
  }
  function renderViewer() {
    const { s, v, j } = flat[pos], c = byCode[state.code], shared = sharedWith(c.code), base = `PPE_Gold_Dataset/${c.code}`;
    $('#viewer-img').src = thumb(s, v.f);
    $('#viewer-img').alt = `${partKo[c.part]} ${ST[s.st].ko} 합성 이미지 ${v.f}`;
    $('#viewer-title').textContent = shared.length ? partKo[c.part] : `${c.code} ${c.ko}`;
    $('#viewer-body').innerHTML = `
      <dl class="kv">
        ${shared.length ? `<dt>보호구</dt><dd>세부 판정 전 (${[c.code, ...shared].sort().map(name).join(' 또는 ')})</dd>` : ''}
        <dt>착용 상태</dt><dd>${ST[s.st].ko} <code>${s.st}</code></dd>
        <dt>마스크 대상</dt><dd>${ST[s.st].mask}</dd>
        <dt>파일</dt><dd><code>${esc(v.f)}</code></dd>
        <dt>원본 ID</dt><dd><code>${esc(s.id)}</code> (합성 ${j + 1}/${s.v.length})</dd>
        <dt>해상도</dt><dd>${fmt(v.w)} × ${fmt(v.h)} px</dd>
        <dt>위치</dt><dd>${pos + 1} / ${flat.length}</dd>
      </dl>
      <div class="variant-switch" role="group" aria-label="같은 원본의 합성 이미지">${s.v.map((x, k) => `<button type="button" data-vs="${k}" aria-pressed="${k === j}" aria-label="합성 ${k + 1}"><img src="${thumb(s, x.f)}" alt=""></button>`).join('')}</div>
      <h3 class="vh">합성 조건</h3>
      <dl class="kv">
        <dt>조명</dt><dd>${LIGHT[v.light] || '–'}</dd><dt>배경</dt><dd lang="en">${esc(v.floor)}</dd><dt>카메라</dt><dd lang="en">${esc(v.camera)}</dd><dt>스타일</dt><dd lang="en">${esc(v.style)}</dd>
        <dt>변환 강도</dt><dd>${v.strength} <span class="osh-muted">· 구조 유지 ${v.cn}</span></dd>
        <dt>기타</dt><dd>${v.flip ? '좌우 반전 · ' : ''}확대 ${v.zoom} · seed ${v.seed}</dd>
      </dl>
      <h3 class="vh">이 원본의 마스킹 산출물 <span class="virtual">가상 링크</span></h3>
      <ul class="dl-list">
        ${dlItem('', 'Binary Mask', `${base}/masks/${s.id}_O1_mask.png`, `원본 ${s.id}.jpg의 객체 O1 마스크입니다. ${s.st === 'WORN' ? '착용한 보호구를 칠합니다.' : '보호구가 있어야 할 맨 부위를 칠합니다.'} 객체가 여러 개면 O2, O3 … 이 추가됩니다.`)}
        ${dlItem('', 'RGBA 객체 이미지', `${base}/rgba/${s.id}_O1_rgba.png`, `원본 ${s.id}.jpg의 객체 O1 투명 배경 이미지입니다.`)}
        ${dlItem('', '원본 이미지', `${base}/original/${s.id}.jpg`, '마스크 좌표의 기준이 되는 원본 이미지입니다.')}
      </ul>
      ${shared.length ? '<p class="osh-help">보호구 번호가 아직 정해지지 않아, 판정 후 경로의 번호가 바뀔 수 있습니다.</p>' : ''}
      <p class="osh-help">마스킹은 합성 이미지가 아니라 원본 이미지 기준으로 수행합니다. 화면에는 축소한 이미지가 나옵니다. 키보드 ← → 로 이동, Esc로 닫습니다.</p>`;
  }
  const step = d => { pos = (pos + d + flat.length) % flat.length; renderViewer(); };
  $('#viewer-prev').addEventListener('click', () => step(-1));
  $('#viewer-next').addEventListener('click', () => step(1));
  $('#viewer-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', e => {
    if (dlg.open) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });
  viewer.addEventListener('click', e => {
    if (e.target === viewer) return viewer.close();
    const b = e.target.closest('[data-vs]');
    if (b) { pos += +b.dataset.vs - flat[pos].j; renderViewer(); }
  });
  viewer.addEventListener('close', () => { $('#viewer-img').removeAttribute('src'); opener?.focus({ preventScroll: true }); });

  /* ── 기록 항목 · 출처 ───────────────── */
  $('#field-title').textContent = `annotations.csv 기록 항목 ${D.fields.length}개 전체 보기`;
  let group = '';
  $('#schema-rows').innerHTML = D.fields.map(f => {
    const head = f.g !== group ? `<tr class="field-group"><th scope="rowgroup" colspan="4">${esc(f.g)}</th></tr>` : '';
    group = f.g;
    return `${head}<tr><td><code>${esc(f.f)}</code></td><td>${esc(f.what)}</td><td>${esc(f.req)}</td><td>${esc(f.ex) || '–'}</td></tr>`;
  }).join('');
  $('#source-rows').innerHTML = D.sources.map(s => `<tr><td>${esc(s.g)}</td><td><a class="osh-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.t)}</a></td><td>${esc(s.org)}</td><td>${esc(s.ver)}</td></tr>`).join('');

  /* ── 툴팁 ───────────────────────────── */
  const tip = $('#viz-tip');
  const show = (el, x, y) => {
    tip.innerHTML = el.dataset.tip; tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = `${Math.max(8, x + 14 + r.width > innerWidth - 8 ? x - r.width - 14 : x + 14)}px`;
    tip.style.top = `${Math.max(8, y + 14 + r.height > innerHeight - 8 ? y - r.height - 14 : y + 14)}px`;
  };
  const hide = () => { tip.hidden = true; };
  $('#stats').addEventListener('mousemove', e => { const el = e.target.closest('[data-tip]'); el ? show(el, e.clientX, e.clientY) : hide(); });
  $('#stats').addEventListener('mouseleave', hide);
  $('#stats').addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); show(el, r.right, r.bottom); } });
  $('#stats').addEventListener('focusout', hide);
  addEventListener('scroll', hide, { passive: true });

  function renderAll() { renderCodeList(); renderDetail(); renderTabs(); renderGallery(); renderDownload(); syncUrl(); }
  renderAll();
})();
