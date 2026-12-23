/* 기인물 이미지 조회 DEMO — 데이터: assets/data.js */
(() => {
  'use strict';
  const D = window.OIICS_DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => n.toLocaleString('ko-KR');

  if (!D) {
    $('#main').insertAdjacentHTML('afterbegin', '<p class="osh-note osh-note--error" role="alert">데이터 파일(assets/data.js)을 읽을 수 없습니다. 파일이 함께 배포되었는지 확인해 주세요.</p>');
    return;
  }

  const LEVELS = ['level1', 'level2', 'level3', 'level4'];
  const LV = {
    level1: { n: 1, name: '일반 환경', def: '산업현장에서 대상 기인물의 전체 형태가 명확하게 보이는 이미지입니다. 정면·측면·후면 등 다양한 촬영 각도를 포함합니다.', eval: '기본 객체 탐지·분할 성능', caution: '전체 윤곽을 정밀하게 따고, 프레임 안쪽 빈 공간은 배경으로 처리합니다.' },
    level2: { n: 2, name: '복합 환경', def: '작업자, 화물, 적재물, 다른 기계 등이 대상 기인물과 함께 있는 이미지입니다.', eval: '대상 객체와 주변 객체의 분리 성능', caution: '주변 작업자·화물·다른 기계는 마스크에 넣지 않습니다.' },
    level3: { n: 3, name: '가림 환경', def: '작업자나 적재물에 의해 대상 기인물의 일부가 가려진 이미지입니다.', eval: '가림(Occlusion) 대응 성능', caution: '가려진 부분은 추정·복원하지 않고 보이는 영역만 마스킹하며, occluded 항목을 기록합니다.' },
    level4: { n: 4, name: '특수 환경', def: '원거리, 저조도, 특수 촬영 각도이거나 객체가 화면 경계에서 잘린 이미지입니다.', eval: '비정형 환경에서의 객체 식별 성능', caution: '잘림은 truncated로 기록하고, 식별이 어려우면 UNCERTAIN 상태값을 씁니다.' },
  };
  const LIGHT_KO = { 0: '밝은 주광', 1: '따뜻한 저녁 햇빛', 2: '야간 · 청색 형광등', 3: '흐린 날 확산광', 4: '강한 스포트라이트', 5: '먼지 · 빛줄기', 6: '차가운 백색 LED', 7: '나트륨등 · 주황 야간광' };
  const SHOWCASE = '3211'; // Level 카드 대표 이미지: 샘플에 포함된 굴착기
  const PAGE = 24;
  const DL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>';

  const codes = D.codes;
  const byCode = Object.fromEntries(codes.map(c => [c.code, c]));
  const BYTES = D.bytes || {};
  const fmtSize = b => b >= 1e9 ? `${(b / 1e9).toFixed(2)}GB` : b >= 1e6 ? `${Math.round(b / 1e6)}MB` : `${Math.max(1, Math.round(b / 1e3))}KB`;
  const bytesOf = (code, lv) => lv === 'all' ? LEVELS.reduce((a, l) => a + ((BYTES[code] || {})[l] || 0), 0) : ((BYTES[code] || {})[lv] || 0);
  const imgsIn = (code, lv) => (lv === 'all' ? LEVELS : [lv]).reduce((a, l) => a + countOf(code, l)[1], 0);
  const countOf = (code, lv) => (D.counts[code] && D.counts[code][lv]) || [0, 0]; // [세트 수, 이미지 수] 전체 데이터셋 기준
  const setsOf = (code, lv) => (D.sets[code] && D.sets[code][lv]) || [];
  const countSets = (code, lv) => lv === 'all' ? LEVELS.reduce((a, l) => a + countOf(code, l)[0], 0) : countOf(code, lv)[0];
  const parentOf = code => {
    let best = null;
    for (const c of codes) if (c.code !== code && code.startsWith(c.code) && (!best || c.code.length > best.length)) best = c.code;
    return best;
  };
  const childrenOf = code => codes.filter(c => parentOf(c.code) === code).map(c => c.code);
  const thumb = (code, lv, f) => `demo/thumbs/${code}/${lv}/${f}`;
  const full = thumb; // 원본 크기 이미지는 배포하지 않음

  /* ── 상태 ───────────────────────────── */
  const params = new URLSearchParams(location.search);
  const state = {
    code: byCode[params.get('code')] ? params.get('code') : '3211',
    level: LEVELS.includes('level' + params.get('level')) ? 'level' + params.get('level') : 'all',
    shown: PAGE, query: '', major: '',
  };
  function syncUrl() {
    try {
      const p = new URLSearchParams({ code: state.code });
      if (state.level !== 'all') p.set('level', state.level.slice(5));
      history.replaceState(null, '', `?${p}${location.hash}`);
    } catch (_) { /* file:// 에서 막히면 무시 */ }
  }

  /* ── 통계 ───────────────────────────── */
  $('#stat-codes').textContent = fmt(codes.length);
  $('#stat-sets').textContent = fmt(D.setCount);
  $('#stat-images').textContent = fmt(D.imageCount);

  /* ── 구축 진행 현황 (OIICS v3.03: 전체 1,653 · 세분류 1,407) ── */
  (() => {
    if (!$('#pg-bar')) return; // 진행 밴드를 숨긴 경우 건너뜀
    const TOTAL = 1653, FINE_TOTAL = 1407;
    const done = codes.length;
    const tiers = ['세분류', '소분류', '중분류'].map(t => [t, codes.filter(c => c.tier === t).length]).filter(([, n]) => n);
    const fine = codes.filter(c => c.tier === '세분류').length;
    const pct = done / TOTAL * 100;
    $('#pg-total').textContent = fmt(TOTAL);
    $('#pg-done').textContent = fmt(done);
    $('#pg-fine-total').textContent = fmt(FINE_TOTAL);
    $('#pg-pct').textContent = `${pct.toFixed(1)}%`;
    $('#pg-bar').setAttribute('aria-valuenow', done);
    $('#pg-bar').setAttribute('aria-valuetext', `${fmt(TOTAL)}개 중 ${done}건 (${pct.toFixed(1)}%)`);
    $('#pg-fine-bar').setAttribute('aria-valuenow', fine);
    $('#pg-fine-bar').setAttribute('aria-valuetext', `세분류 ${fmt(FINE_TOTAL)}건 중 ${fine}건`);
    $('#pg-fine-num').textContent = `${fine} / ${fmt(FINE_TOTAL)}`;
    $('#pg-tiers').innerHTML = `<li>진행 중 <b>${done}</b>건 구성</li>` + tiers.map(([t, n]) => `<li>${t} <b>${n}</b></li>`).join('');
    // 실제 비율이 매우 작아 막대가 보이도록 최소 폭을 두고, 달리는 사람은 채움 끝에 둔다
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const w = Math.max(pct, 3);
      $('#pg-fill').style.width = `${w}%`;
      $('#pg-runner').style.left = `${w}%`;
      $('#pg-fine-fill').style.width = `${Math.max(fine / FINE_TOTAL * 100, 1)}%`;
    }));
  })();

  /* ── Level 카드 ─────────────────────── */
  const dots = n => `<span class="lv-dots" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  $('#level-cards').innerHTML = LEVELS.map(lv => {
    const L = LV[lv];
    const s = setsOf(SHOWCASE, lv)[0];
    const total = codes.reduce((a, c) => a + countSets(c.code, lv), 0);
    const imgN = codes.reduce((a, c) => a + imgsIn(c.code, lv), 0);
    const imgs = s ? s.v.map((v, i) => `<img src="${thumb(SHOWCASE, lv, v.f)}" alt="${i ? '' : `${L.name} 예시: ${esc(byCode[SHOWCASE].ko)} 합성 이미지`}" loading="lazy">`).join('') : '';
    return `<article class="osh-card level-card">
      <div class="thumb">${imgs}</div>
      <div class="body">
        <span class="lv-tag">${dots(L.n)} Level ${L.n}</span>
        <h3>${L.name}</h3>
        <p>${L.def}</p>
        <p class="eval">평가 목적 · <b>${L.eval}</b></p>
        <p class="caution"><strong>작업 주의</strong> · ${L.caution}</p>
        <p class="count">전체 ${fmt(total)}세트 · 합성 ${fmt(imgN)}장</p>
        <a class="osh-link" href="#browse" data-go-level="${lv}">Level ${L.n} 이미지 보기</a>
      </div>
    </article>`;
  }).join('');
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-go-level]');
    if (a) { state.level = a.dataset.goLevel; state.shown = PAGE; renderAll(); }
  });

  /* ── 코드 목록 ──────────────────────── */
  const majors = [...new Set(codes.map(c => c.major))];
  $('#major-filter').insertAdjacentHTML('beforeend', majors.map(m => `<option>${esc(m)}</option>`).join(''));
  function renderCodeList() {
    const q = state.query.trim().toLowerCase();
    const hit = c => (!state.major || c.major === state.major) &&
      (!q || [c.code, c.ko, c.en, c.major].some(s => s.toLowerCase().includes(q)));
    const list = codes.filter(hit);
    $('#code-count').textContent = list.length === codes.length ? `기인물 ${codes.length}종` : `${codes.length}종 중 ${list.length}종 표시`;
    if (!list.length) {
      $('#code-list').innerHTML = '<p class="code-empty">일치하는 기인물이 없습니다. 검색어나 대분류를 바꿔 주세요.</p>';
      return;
    }
    $('#code-list').innerHTML = majors.filter(m => list.some(c => c.major === m)).map(m => `
      <div class="code-group" role="group" aria-label="${esc(m)}">
        <h3>${esc(m)}</h3>
        ${list.filter(c => c.major === m).map(c => `
          <button type="button" class="code-item ${parentOf(c.code) ? 'child' : ''}" data-code="${c.code}" aria-current="${c.code === state.code}">
            <span class="c">${c.code}</span>
            <span><span class="n">${esc(c.ko)}</span></span>
            <span class="k">${fmt(countSets(c.code, 'all'))}</span>
          </button>`).join('')}
      </div>`).join('');
  }
  $('#code-search').addEventListener('input', e => { state.query = e.target.value; renderCodeList(); });
  $('#major-filter').addEventListener('change', e => { state.major = e.target.value; renderCodeList(); });
  $('#code-list').addEventListener('click', e => {
    const b = e.target.closest('[data-code]');
    if (!b) return;
    selectCode(b.dataset.code, false);
    if (matchMedia('(max-width: 850px)').matches) $('#code-detail').scrollIntoView({ block: 'start' });
  });
  function selectCode(code, scroll) {
    state.code = code; state.shown = PAGE;
    renderAll();
    if (scroll) $('#code-detail').scrollIntoView({ block: 'start' });
  }

  /* ── 코드 상세 ──────────────────────── */
  function renderDetail() {
    const c = byCode[state.code];
    const p = parentOf(c.code), kids = childrenOf(c.code);
    const sibs = p ? childrenOf(p).filter(x => x !== c.code) : [];
    const chip = x => `<button type="button" class="chip" data-jump="${x}">${x} ${esc(byCode[x].ko)}</button>`;
    const related = [
      p ? `<div class="related"><span>상위 코드</span>${chip(p)}</div>` : '',
      kids.length ? `<div class="related"><span>하위 코드</span>${kids.map(chip).join('')}</div>` : '',
      sibs.length ? `<div class="related"><span>구분 주의 (같은 상위)</span>${sibs.map(chip).join('')}</div>` : '',
    ].join('');
    $('#code-detail').innerHTML = `
      <div class="detail-top">
        <span class="detail-code">${c.code}</span>
        <span class="osh-badge">${esc(c.tier)}</span>
        <span class="osh-badge">${esc(c.major)}</span>
      </div>
      <h3>${esc(c.ko)}</h3>
      <p class="en" lang="en">${esc(c.en)}</p>
      <div class="def-grid">
        <div class="def-box ${c.defKo ? '' : 'empty'}"><h4>한글 정의</h4><p>${c.defKo ? esc(c.defKo) : '코드표에 정의가 없습니다. 명칭과 상위 분류를 기준으로 판단합니다.'}</p></div>
        <div class="def-box ${c.defEn ? '' : 'empty'}" lang="en"><h4>영문 정의 (OIICS)</h4><p>${c.defEn ? esc(c.defEn) : 'No definition in the code list.'}</p></div>
      </div>
      ${related}
      <div class="level-mini" aria-label="Level별 세트 수">
        ${LEVELS.map(lv => `<div><b>${fmt(countSets(c.code, lv))}</b>Level ${LV[lv].n} · ${LV[lv].name}</div>`).join('')}
      </div>
      <div class="img-dl">
        <div class="img-dl-head"><h4>이 기인물 이미지 내려받기</h4><span class="virtual">DEMO · 가상 링크</span></div>
        <div class="img-dl-row">
          <a class="osh-button img-dl-main" href="downloads/synthetic/${c.code}.zip" data-virtual="downloads/synthetic/${c.code}.zip" data-kind="image"
             data-desc="${c.code} ${esc(c.ko)}의 Level 1~4 합성 이미지 ${fmt(imgsIn(c.code, 'all'))}장과 생성 조건 파일(_syn_meta.json)을 묶은 ZIP입니다 · 약 ${fmtSize(bytesOf(c.code, 'all'))}">
            ${DL_ICON}<span>${c.code} 전체<small>${fmt(imgsIn(c.code, 'all'))}장 · ${fmtSize(bytesOf(c.code, 'all'))}</small></span></a>
          <div class="img-dl-levels" role="group" aria-label="Level별 내려받기">
            ${LEVELS.map(lv => imgsIn(c.code, lv) ? `<a class="dl-link" href="downloads/synthetic/${c.code}_${lv}.zip" data-virtual="downloads/synthetic/${c.code}_${lv}.zip" data-kind="image"
               data-desc="${c.code} ${esc(c.ko)} Level ${LV[lv].n} ${LV[lv].name} 합성 이미지 ${fmt(imgsIn(c.code, lv))}장 · 약 ${fmtSize(bytesOf(c.code, lv))}"
               aria-label="Level ${LV[lv].n} ${LV[lv].name} 이미지 ${fmt(imgsIn(c.code, lv))}장 내려받기">${DL_ICON}L${LV[lv].n} ${LV[lv].name}<small>${fmt(imgsIn(c.code, lv))}장</small></a>` : '').join('')}
          </div>
        </div>
      </div>`;
  }
  $('#code-detail').addEventListener('click', e => {
    const b = e.target.closest('[data-jump]');
    if (b) selectCode(b.dataset.jump, true);
  });

  /* ── 갤러리 ─────────────────────────── */
  function currentSets() {
    const lvs = state.level === 'all' ? LEVELS : [state.level];
    return lvs.flatMap(lv => setsOf(state.code, lv).map(s => ({ ...s, lv })));
  }
  function renderTabs() {
    const tabs = [['all', '전체'], ...LEVELS.map(lv => [lv, `L${LV[lv].n} ${LV[lv].name}`])];
    $('#level-tabs').innerHTML = tabs.map(([k, label]) =>
      `<button type="button" class="level-tab" data-level="${k}" aria-pressed="${state.level === k}">${label}<small>${countSets(state.code, k)}</small></button>`).join('');
  }
  $('#level-tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-level]');
    if (!b) return;
    state.level = b.dataset.level; state.shown = PAGE;
    renderTabs(); renderGallery(); syncUrl();
  });
  function renderGallery() {
    const c = byCode[state.code];
    const all = currentSets();
    const vis = all.slice(0, state.shown);
    const note = state.level === 'all'
      ? `Level 1~4 전체를 보여 줍니다. 한 카드는 원본 이미지 1장에서 만든 합성 이미지 3장입니다.`
      : `<strong>Level ${LV[state.level].n} ${LV[state.level].name}</strong> · ${LV[state.level].def} <br><strong>작업 주의</strong> · ${LV[state.level].caution}`;
    $('#level-note').innerHTML = note;
    $('#gallery-status').textContent = all.length
      ? `${c.code} ${c.ko} · ${fmt(all.length)}세트 중 ${fmt(vis.length)}세트 표시 (합성 ${fmt(all.reduce((a, s) => a + s.v.length, 0))}장)`
      : '이 조건에 해당하는 이미지가 없습니다.';
    if (!all.length) {
      $('#gallery').innerHTML = `<p class="gallery-empty">${c.code} ${esc(c.ko)}의 ${state.level === 'all' ? '' : `Level ${LV[state.level].n} `}합성 이미지가 아직 없습니다. 다른 Level을 선택해 주세요.</p>`;
      $('#gallery-more').innerHTML = '';
      return;
    }
    $('#gallery').innerHTML = vis.map((s, si) => {
      const [m, ...rest] = s.v;
      return `<article class="set-card">
        <button type="button" class="set-main" data-open="${si}" data-v="0" aria-label="${s.id} 합성 1 크게 보기">
          <img src="${thumb(state.code, s.lv, m.f)}" alt="${esc(c.ko)} ${LV[s.lv].name} 합성 이미지 ${s.id}" loading="lazy" width="${m.w}" height="${m.h}">
          <span class="lv">L${LV[s.lv].n}</span>
        </button>
        <div class="set-variants">${s.v.map((v, vi) => `<button type="button" data-open="${si}" data-v="${vi}" aria-label="${s.id} 합성 ${vi + 1} 크게 보기"><img src="${thumb(state.code, s.lv, v.f)}" alt="" loading="lazy"></button>`).join('')}</div>
        <div class="set-meta"><span class="id">${s.id}</span><span class="st">마스크 · 가상</span></div>
      </article>`;
    }).join('');
    $('#gallery-more').innerHTML = all.length > vis.length
      ? `<button type="button" class="osh-button osh-button--secondary" id="more-btn">${fmt(Math.min(PAGE, all.length - vis.length))}세트 더 보기 (남은 ${fmt(all.length - vis.length)}세트)</button>` : '';
  }
  $('#gallery-more').addEventListener('click', e => {
    if (e.target.id !== 'more-btn') return;
    const first = state.shown;
    state.shown += PAGE; renderGallery();
    const btn = $(`#gallery [data-open="${first}"]`);
    if (btn) btn.focus({ preventScroll: true });
  });
  $('#gallery').addEventListener('click', e => {
    const b = e.target.closest('[data-open]');
    if (b) openViewer(+b.dataset.open, +b.dataset.v, b);
  });

  /* ── 가상 다운로드 ──────────────────── */
  const dlItem = (tag, title, path, desc) => `
    <li class="dl-item">
      <span class="dl-ico" aria-hidden="true">${tag}</span>
      <div><div class="t">${title}</div><div class="p">${esc(path)}</div></div>
      <a class="dl-link" href="${esc(path)}" data-virtual="${esc(path)}" data-desc="${esc(desc)}">${DL_ICON}내려받기</a>
    </li>`;
  function renderCodeDownload() {
    const c = byCode[state.code];
    const n = countSets(c.code, 'all');
    $('#code-download').innerHTML = `
      <div class="head">
        <div>
          <h3 class="osh-card-title" id="dl-title">${c.code} ${esc(c.ko)} · 마스킹 작업물 내려받기</h3>
          <p class="osh-help">원본 ${fmt(n)}장 기준 산출물 묶음입니다. 객체가 여러 개면 객체 ID(_01, _02 …)별로 파일이 나뉩니다.</p>
        </div>
        <span class="virtual">DEMO · 가상 링크</span>
      </div>
      <ul class="dl-list">
        ${dlItem('ZIP', '코드 전체 묶음 (original · masks · rgba)', `Gold_Dataset/${c.code}.zip`, `${c.code} 폴더 전체를 압축한 파일입니다.`)}
        ${dlItem('MASK', 'Binary Mask 묶음 · PNG 8-bit 단일 채널', `Gold_Dataset/${c.code}/masks/`, '객체 255 / 배경 0, 원본과 같은 해상도의 객체별 마스크입니다.')}
        ${dlItem('RGBA', 'RGBA 투명 배경 객체 이미지 묶음', `Gold_Dataset/${c.code}/rgba/`, 'Alpha 채널이 Binary Mask와 일치하는 투명 배경 객체 이미지입니다.')}
        ${dlItem('CSV', `annotations.csv · ${c.code} 행만`, `Gold_Dataset/annotations_${c.code}.csv`, '객체 인스턴스 1개당 1행, 24개 필드의 UTF-8 CSV입니다.')}
      </ul>
      <p class="osh-help">작업 업체 자체 검수와 연구진 최종 검수(OpenCV 자동 검증 + 육안)를 통과한 데이터만 연결할 예정입니다.</p>`;
  }
  const dlg = $('#dl-dialog');
  const DLG_COPY_MASK = $('#dl-dialog-copy').textContent;
  const DLG_COPY_IMAGE = '이 DEMO는 이미지를 압축 파일로 내려받지 않습니다. 실제 배포 때는 아래 경로의 ZIP 파일이 이 버튼에 연결됩니다.';
  (function initDlAll() {
    const total = codes.reduce((a, c) => a + bytesOf(c.code, 'all'), 0);
    const n = D.imageCount;
    const btn = $('#dl-all-btn');
    btn.innerHTML = `${DL_ICON}전체 이미지 내려받기`;
    btn.dataset.desc = `기인물 ${codes.length}종 · Level 1~4 합성 이미지 ${fmt(n)}장과 생성 조건 파일(_syn_meta.json)을 material_synthetic/{코드}/level1~4 구조 그대로 묶은 ZIP입니다 · 약 ${fmtSize(total)}`;
    $('#dl-all-meta').innerHTML = `${codes.length}종 · ${fmt(n)}장 · 약 ${fmtSize(total)} <span class="virtual">DEMO · 가상 링크</span>`;
  })();
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-virtual]');
    if (!a) return;
    e.preventDefault();
    $('#dl-dialog-copy').textContent = a.dataset.kind === 'image' ? DLG_COPY_IMAGE : DLG_COPY_MASK;
    $('#dl-dialog-path').textContent = a.dataset.virtual;
    $('#dl-dialog-desc').textContent = a.dataset.desc || '';
    $('#dl-copy-status').textContent = '';
    dlg.showModal();
  });
  $('#dl-close').addEventListener('click', () => dlg.close());
  $('#dl-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#dl-dialog-path').textContent); $('#dl-copy-status').textContent = '경로를 복사했습니다.'; }
    catch (_) { $('#dl-copy-status').textContent = '이 브라우저에서는 복사할 수 없습니다. 경로를 직접 선택해 복사해 주세요.'; }
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  /* ── 크게 보기 ──────────────────────── */
  const viewer = $('#viewer');
  let flat = [], pos = 0, opener = null;
  function openViewer(si, vi, from) {
    const sets = currentSets();
    flat = sets.flatMap((s, i) => s.v.map((v, j) => ({ s, v, i, j })));
    pos = flat.findIndex(x => x.i === si && x.j === vi);
    opener = from;
    renderViewer();
    viewer.showModal();
  }
  function renderViewer() {
    const { s, v, j } = flat[pos];
    const c = byCode[state.code];
    const L = LV[s.lv];
    const img = $('#viewer-img');
    img.src = full(state.code, s.lv, v.f);
    img.alt = `${c.ko} ${L.name} 합성 이미지 ${v.f}`;
    $('#viewer-title').textContent = `${c.code} ${c.ko}`;
    const lightKo = LIGHT_KO[v.light] ? `${LIGHT_KO[v.light]}` : '';
    const lightEn = D.lights && D.lights[v.light] ? D.lights[v.light] : '';
    const imgId = s.id;
    $('#viewer-body').innerHTML = `
      <dl class="kv">
        <dt>Level</dt><dd>Level ${L.n} · ${L.name}</dd>
        <dt>파일</dt><dd><code>${esc(v.f)}</code></dd>
        <dt>원본 ID</dt><dd><code>${esc(imgId)}</code> (합성 ${j + 1}/3)</dd>
        <dt>해상도</dt><dd>${fmt(v.w)} × ${fmt(v.h)} px</dd>
        <dt>위치</dt><dd>${pos + 1} / ${flat.length}</dd>
      </dl>
      <div class="variant-switch" role="group" aria-label="같은 원본의 합성 이미지">
        ${s.v.map((x, k) => `<button type="button" data-vs="${k}" aria-pressed="${k === j}" aria-label="합성 ${k + 1}"><img src="${thumb(state.code, s.lv, x.f)}" alt=""></button>`).join('')}
      </div>
      <h3 class="vh">합성 조건 <span class="osh-help">(_syn_meta.json)</span></h3>
      <dl class="kv">
        <dt>조명</dt><dd>${esc(lightKo)}${lightEn ? `<br><span class="osh-muted" lang="en">${esc(lightEn)}</span>` : ''}</dd>
        <dt>바닥</dt><dd lang="en">${esc(v.floor)}</dd>
        <dt>카메라</dt><dd lang="en">${esc(v.camera)}</dd>
        <dt>스타일</dt><dd lang="en">${esc(v.style)}</dd>
        <dt>변환 강도</dt><dd>${v.strength ?? '–'} <span class="osh-muted">· 구조 유지 ${v.cn ?? '–'}</span></dd>
        <dt>기타</dt><dd>${v.flip ? '좌우 반전 · ' : ''}확대 ${v.zoom ?? '–'} · seed ${v.seed ?? '–'}</dd>
      </dl>
      <h3 class="vh">이 원본의 마스킹 산출물 <span class="virtual">가상 링크</span></h3>
      <ul class="dl-list">
        ${dlItem('', 'Binary Mask', `Gold_Dataset/${state.code}/masks/${imgId}_01_mask.png`, `원본 ${imgId}.jpg의 객체 01 마스크입니다. 객체가 여러 개면 _02, _03 … 이 추가됩니다.`)}
        ${dlItem('', 'RGBA 객체 이미지', `Gold_Dataset/${state.code}/rgba/${imgId}_01_rgba.png`, `원본 ${imgId}.jpg의 객체 01 투명 배경 이미지입니다.`)}
        ${dlItem('', '원본 이미지', `Gold_Dataset/${state.code}/original/${imgId}.jpg`, '마스크 좌표의 기준이 되는 원본 이미지입니다.')}
      </ul>
      <p class="osh-help">마스킹은 합성 이미지가 아니라 원본 이미지 기준으로 수행합니다. 키보드 ← → 로 이동, Esc로 닫습니다.</p>`;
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
    if (b) { const cur = flat[pos]; pos = flat.findIndex(x => x.i === cur.i && x.j === +b.dataset.vs); renderViewer(); }
  });
  viewer.addEventListener('close', () => { $('#viewer-img').removeAttribute('src'); if (opener) opener.focus({ preventScroll: true }); });

  /* ── 산출물 스키마 표 ───────────────── */
  const FIELDS = [
    ['image_id', '원본 이미지 고유식별자'], ['object_id', '객체 고유식별자'], ['oiics_code', '기인물 표준코드 (문자열)'], ['label_en', '기인물 영문명칭'],
    ['label_ko', '기인물 한글명칭'], ['image_type', '이미지 환경 유형 (Level)'], ['original_path', '원본 이미지 경로'], ['mask_path', 'Binary Mask 경로'],
    ['rgba_path', 'RGBA 이미지 경로'], ['image_width', '원본 가로 크기'], ['image_height', '원본 세로 크기'], ['bbox_x', 'Bounding Box X좌표'],
    ['bbox_y', 'Bounding Box Y좌표'], ['bbox_width', 'Bounding Box 가로'], ['bbox_height', 'Bounding Box 세로'], ['square_x', 'Square ROI X좌표'],
    ['square_y', 'Square ROI Y좌표'], ['square_size', 'Square ROI 한 변'], ['padding_required', '패딩 필요 여부'], ['mask_area', '객체 픽셀 수'],
    ['occluded', '객체 가림 여부'], ['truncated', '객체 잘림 여부'], ['annotation_status', '라벨링 작업 상태'], ['note', '특이사항·판단 근거'],
  ];
  const half = FIELDS.length / 2;
  $('#schema-rows').innerHTML = FIELDS.slice(0, half).map((f, i) => {
    const g = FIELDS[i + half];
    return `<tr><td><code>${f[0]}</code></td><td>${f[1]}</td><td><code>${g[0]}</code></td><td>${g[1]}</td></tr>`;
  }).join('');

  /* ── 데이터셋 통계 그래프 ─────────────── */
  (() => {
    if (!$('#stats')) return;
    const OIICS_TOTAL = 1653, FINE_TOTAL = 1407;
    const C_FINE = '#003876', C_UPPER = '#6a9bd8', C_REST = '#e3e9f2', C_BAR = '#1769c2';
    const imgsOf = imgsIn;
    const pct = (a, b) => (a / b * 100).toFixed(1) + '%';
    const goBrowse = (code, lv) => {
      state.code = code; state.level = lv || 'all'; state.shown = PAGE;
      state.major = ''; state.query = ''; $('#major-filter').value = ''; $('#code-search').value = '';
      renderAll(); $('#browse').scrollIntoView({ block: 'start' });
    };

    // 1. 커버리지 와플
    const fine = codes.filter(c => c.tier === '세분류');
    const upper = codes.filter(c => c.tier !== '세분류');
    $('#cov-done').textContent = fmt(codes.length);
    $('#cov-sub').innerHTML = `전체의 <b>${pct(codes.length, OIICS_TOTAL)}</b> · 세분류 기준 <b>${fine.length} / ${fmt(FINE_TOTAL)}</b> (${pct(fine.length, FINE_TOTAL)})`;
    const cell = (c, color) => `<button type="button" class="wf on" style="--c:${color}" data-goto="${c.code}" data-tip="<b>${c.code} ${esc(c.ko)}</b><br>${esc(c.tier)} · ${esc(c.major)}<br>세트 ${countSets(c.code, 'all')} · 합성 ${imgsOf(c.code, 'level1') + imgsOf(c.code, 'level2') + imgsOf(c.code, 'level3') + imgsOf(c.code, 'level4')}장" aria-label="${c.code} ${esc(c.ko)}"></button>`;
    $('#waffle').innerHTML = fine.map(c => cell(c, C_FINE)).join('') + upper.map(c => cell(c, C_UPPER)).join('') +
      '<i class="wf"></i>'.repeat(OIICS_TOTAL - codes.length);
    $('#cov-legend').innerHTML = [
      [C_FINE, `진행 중 · 세분류`, fine.length], [C_UPPER, `진행 중 · 중·소분류`, upper.length], [C_REST, '아직 시작 전', OIICS_TOTAL - codes.length],
    ].map(([c, l, n]) => `<li><span class="sw" style="--c:${c}"></span>${l} <b>${fmt(n)}</b></li>`).join('');

    // 2. 대분류 막대
    const majorsAll = [...new Set(codes.map(c => c.major))];
    const mrows = majorsAll.map(m => {
      const cs = codes.filter(c => c.major === m);
      const sets = cs.reduce((a, c) => a + countSets(c.code, 'all'), 0);
      const imgs = cs.reduce((a, c) => a + LEVELS.reduce((b, l) => b + imgsOf(c.code, l), 0), 0);
      return { m, n: cs.length, sets, imgs };
    }).sort((a, b) => b.n - a.n);
    const mmax = Math.max(...mrows.map(r => r.n));
    $('#major-bars').innerHTML = mrows.map(r => `
      <button type="button" class="hbar" data-major="${esc(r.m)}" data-tip="<b>${esc(r.m)}</b><br>코드 ${r.n}종 · 세트 ${fmt(r.sets)} · 합성 ${fmt(r.imgs)}장">
        <span class="hl">${esc(r.m)}</span>
        <span class="ht"><span class="hf" style="--w:${r.n / mmax * 100}%;--c:${C_BAR}"></span><span class="hv">${r.n}종</span></span>
      </button>`).join('');
    $('#major-table').innerHTML = `<thead><tr><th scope="col">대분류</th><th scope="col">코드 수</th><th scope="col">세트</th><th scope="col">합성 이미지</th></tr></thead><tbody>${mrows.map(r => `<tr><td>${esc(r.m)}</td><td>${r.n}</td><td>${fmt(r.sets)}</td><td>${fmt(r.imgs)}</td></tr>`).join('')}</tbody>`;
    $('#major-bars').addEventListener('click', e => {
      const b = e.target.closest('[data-major]');
      if (!b) return;
      state.major = b.dataset.major; $('#major-filter').value = state.major; renderCodeList();
      $('#browse').scrollIntoView({ block: 'start' });
    });

    // 공통: 클릭 이동
    $('#stats').addEventListener('click', e => {
      const b = e.target.closest('[data-goto]');
      if (b) goBrowse(b.dataset.goto, b.dataset.lv);
    });

    // 공통: 툴팁 (마우스·키보드 포커스)
    const tip = $('#viz-tip');
    const show = (el, x, y) => {
      tip.innerHTML = el.dataset.tip; tip.hidden = false;
      const r = tip.getBoundingClientRect();
      let left = x + 14, topY = y + 14;
      if (left + r.width > innerWidth - 8) left = x - r.width - 14;
      if (topY + r.height > innerHeight - 8) topY = y - r.height - 14;
      tip.style.left = `${Math.max(8, left)}px`; tip.style.top = `${Math.max(8, topY)}px`;
    };
    const hide = () => { tip.hidden = true; };
    $('#stats').addEventListener('mousemove', e => { const el = e.target.closest('[data-tip]'); el ? show(el, e.clientX, e.clientY) : hide(); });
    $('#stats').addEventListener('mouseleave', hide);
    $('#stats').addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); show(el, r.right, r.bottom); } });
    $('#stats').addEventListener('focusout', hide);
    addEventListener('scroll', hide, { passive: true });
  })();

  /* ── 실제 작업 예시 (작업 요청서) ─────── */
  (() => {
    const E = window.GOLD_EXAMPLES;
    if (!E || !$('#examples')) return;
    const G = 'assets/Gold_Dataset/';
    const VIEWS = {
      overlay: ['BBox · ROI', r => `assets/examples/${r.image_id}_overlay.jpg`, r => '초록색은 Bounding Box, 파란색은 Square ROI입니다. ' + (r.padding_required === 'true'
        ? 'ROI가 이미지 경계를 벗어나 좌표는 그대로 두고 패딩 필요로 기록합니다.' : '원본에서 굴착기 주변만 잘라 표시했으며, 좌표는 원본 전체 기준입니다.')],
      mask: ['Binary Mask', r => G + r.mask_path, () => '객체 255, 배경 0인 단일 채널 PNG입니다.'],
      rgba: ['RGBA', r => G + r.rgba_path, () => '마스크를 Alpha 채널로 쓴 투명 배경 PNG입니다.'],
    };
    let cur = 0, view = 'overlay';
    const btn = (attr, val, on, label) => `<button type="button" class="level-tab" data-${attr}="${val}" aria-pressed="${on}">${label}</button>`;
    const yn = v => v === 'true' ? '예' : v === 'false' ? '아니요' : '기록 없음';
    function render() {
      const r = E.rows[cur], [label, src, cap] = VIEWS[view];
      $('#ex-tabs').innerHTML = E.rows.map((x, i) => btn('ex', i, i === cur, `${x.image_id} · L${x.image_type.slice(5)} ${LV[x.image_type.toLowerCase()].name}`)).join('');
      $('#ex-views').innerHTML = Object.entries(VIEWS).map(([k, v]) => btn('view', k, k === view, v[0])).join('');
      $('#ex-stage').dataset.view = view;
      $('#ex-img').src = src(r);
      $('#ex-img').alt = `${r.image_id} ${r.label_ko} ${label}`;
      $('#ex-caption').textContent = cap(r);
      const kv = [
        ['원본 크기', `${fmt(r.image_width)} × ${fmt(r.image_height)} px`],
        ['BBox', `x ${r.bbox_x}, y ${r.bbox_y}, ${r.bbox_width} × ${r.bbox_height}`],
        ['Square ROI', `x ${r.square_x}, y ${r.square_y}, 한 변 ${r.square_size}`],
        ['패딩 필요', yn(r.padding_required)], ['마스크 면적', `${fmt(r.mask_area)} px`],
        ['가림', yn(r.occluded)], ['잘림', yn(r.truncated)], ['상태값', r.annotation_status], ['비고', r.note],
      ];
      $('#ex-meta').innerHTML = `<dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        <ul class="check-list ex-checks">${E.checks.map(c => `<li><span class="ok" aria-hidden="true">✓</span>${esc(c)}</li>`).join('')}</ul>
        <div class="osh-actions">
          <a class="dl-link" download href="${G + r.mask_path}">${DL_ICON}마스크</a>
          <a class="dl-link" download href="${G + r.rgba_path}">${DL_ICON}RGBA</a>
          <a class="dl-link" download href="${G}annotations.csv">${DL_ICON}annotations.csv</a>
        </div>`;
    }
    $('#examples').addEventListener('click', e => {
      const b = e.target.closest('[data-ex], [data-view]');
      if (!b || b.id === 'ex-stage') return;
      const attr = b.dataset.ex != null ? 'ex' : 'view', val = b.dataset[attr];
      if (attr === 'ex') cur = +val; else view = val;
      render();
      $(`#examples button[data-${attr}="${val}"]`).focus({ preventScroll: true });
    });
    render();
  })();

  /* ── 전체 렌더 ──────────────────────── */
  function renderAll() {
    renderCodeList(); renderDetail(); renderTabs(); renderGallery(); renderCodeDownload(); syncUrl();
  }
  renderAll();
})();
