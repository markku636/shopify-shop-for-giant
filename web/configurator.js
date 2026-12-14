/* Custom bike configurator.
   Validation/pricing uses the shared GiantLogic module (same code the API runs).
   Builds are persisted through /api/builds with a localStorage fallback.
   Simple interactions go through hy4-flash. */

(function () {
  const C = window.GIANT_CATALOG;
  const L = window.GiantLogic;
  const $ = s => document.querySelector(s);
  let groups = C.groups;
  let rules = C.rules;
  const groupBy = code => groups.find(g => g.code === code);
  const opt = (code, optionCode) => groupBy(code)?.options.find(o => o.code === optionCode);

  const state = { selections: {}, status: 'draft' };

  function toast(message) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  const lockedReason = g => L.lockedReason(g, state.selections.frame, rules);
  const available = o => L.optionAvailable(o, state.selections.frame);
  const compute = () => L.compute(state.selections, groups, rules);
  const codeNow = () => L.buildCode(state.selections, groups);

  function sanitize() { state.selections = L.sanitize(state.selections, groups, rules); }

  function defaults() {
    return {
      frame: opt('frame', 'propel'),
      size: opt('size', 'm'),
      color: opt('color', 'carbon'),
      groupset: opt('groupset', '105-di2'),
      wheelset: opt('wheelset', 'slr2-50'),
      addons: []
    };
  }

  /* ---- Rendering --------------------------------------------------------- */
  function renderGroups() {
    $('#option-groups').innerHTML = groups.map((g, i) => {
      const locked = lockedReason(g);
      const cur = state.selections[g.code];
      const body = g.code === 'color'
        ? `<div class="swatch-row" role="group" aria-label="${g.label}">${g.options.map(o => {
            const ok = available(o);
            const selected = cur?.code === o.code;
            return `<button class="swatch-btn ${selected ? 'is-selected' : ''} ${!ok || locked ? 'is-disabled' : ''}"
                data-group="${g.code}" data-option="${o.code}" ${!ok || locked ? 'disabled' : ''}
                aria-pressed="${selected}" aria-label="${o.label} · ${HY4Flash.describe(o)}" title="${HY4Flash.describe(o)}">
              <span class="dot" style="--swatch:${o.swatch}" aria-hidden="true"></span>
              <span class="cap">${o.label}<small>${o.zh}</small></span>
            </button>`;
          }).join('')}</div>`
        : `<div class="group-body" role="group" aria-label="${g.label}">${g.options.map(o => {
            const ok = available(o);
            const selected = g.multiple ? (cur || []).some(x => x.code === o.code) : cur?.code === o.code;
            return `<button class="option ${selected ? 'is-selected' : ''} ${!ok || locked ? 'is-disabled' : ''}"
                data-group="${g.code}" data-option="${o.code}" ${!ok || locked ? 'disabled' : ''}
                aria-pressed="${selected}" title="${HY4Flash.describe(o)}">
              <span class="label">${o.label}</span><span class="zh">${o.zh}</span>
              <span class="delta">${g.code === 'frame'
                ? `Base ${formatMoney(o.priceCents)}`
                : (o.priceCents ? (o.priceCents > 0 ? '+' : '') + formatMoney(o.priceCents) : 'Included')}${o.weightG ? ' · ' + (o.weightG > 0 ? '+' : '') + o.weightG + 'g' : ''}</span>
            </button>`;
          }).join('')}</div>`;

      return `<section class="option-group">
        <div class="group-head">
          <div><span class="idx">0${i + 1}</span> <h3 style="display:inline">${g.label}</h3> <span class="zh">${g.zh || ''}</span></div>
          <span class="req">${locked ? 'Fixed spec' : g.required ? 'Required' : 'Optional'}</span>
        </div>
        ${locked ? `<p class="hint" style="padding:var(--space-4) var(--space-5) 0">${locked}</p>` : ''}
        ${body}
      </section>`;
    }).join('');
  }

  function renderSummary(totals) {
    const s = state.selections;
    const lines = [`<div class="summary-line"><span>Base · ${s.frame?.label || '—'}</span><b>${formatMoney(totals.baseCents)}</b></div>`];
    groups.filter(g => g.code !== 'frame').forEach(g => {
      if (lockedReason(g)) return;
      const list = L.selectedList(state.selections[g.code]);
      if (!list.length) return;
      const delta = list.reduce((n, o) => n + (o.priceCents || 0), 0);
      lines.push(`<div class="summary-line"><span>${g.label} · ${list.map(o => o.label).join(', ')}</span><b>${delta ? '+' + formatMoney(delta) : 'Included'}</b></div>`);
    });
    lines.push(`<div class="summary-line"><span>Estimated weight</span><b>${(totals.weightG / 1000).toFixed(2)} kg</b></div>`);
    lines.push(`<div class="summary-line"><span>Build code</span><b>${codeNow()}</b></div>`);
    $('#summary-lines').innerHTML = lines.join('');
    $('#summary-total').textContent = formatMoney(totals.totalCents);
  }

  function renderPreview(totals) {
    const s = state.selections;
    const img = s.color?.image || s.frame?.image || '';
    const el = $('#preview-img');
    if (el.getAttribute('src') !== img) {
      el.style.opacity = '0';
      setTimeout(() => { el.src = img; el.alt = `${HY4Flash.nameBuild(s)} preview`; el.style.opacity = '1'; }, 120);
    }
    $('#build-name').textContent = HY4Flash.nameBuild(s);
    $('#build-code').textContent = codeNow();
    $('#preview-weight').textContent = (totals.weightG / 1000).toFixed(2) + ' kg';

    const status = state.status === 'saved' ? 'saved' : totals.missing.length ? 'invalid' : 'valid';
    const pill = $('#build-status');
    pill.className = 'status-pill is-' + status;
    pill.textContent = status === 'saved' ? 'Saved' : status === 'valid' ? 'Valid build' : 'Incomplete';
    $('#validation-hint').textContent = totals.missing.length
      ? `尚缺：${totals.missing.map(g => g.label).join('、')}。`
      : `相容性檢查通過 · ${formatMoney(totals.totalCents)} · ${(totals.weightG / 1000).toFixed(2)} kg`;
    $('#add-build').disabled = totals.missing.length > 0;
    $('#save-build').disabled = totals.missing.length > 0;
  }

  function render() {
    const totals = compute();
    renderGroups();
    renderSummary(totals);
    renderPreview(totals);
  }

  function onOptionClick(e) {
    const btn = e.target.closest('[data-option]');
    if (!btn || btn.disabled) return;
    const g = groupBy(btn.dataset.group);
    const o = g.options.find(x => x.code === btn.dataset.option);
    if (g.multiple) {
      const list = state.selections[g.code] || [];
      state.selections[g.code] = list.some(x => x.code === o.code)
        ? list.filter(x => x.code !== o.code) : [...list, o];
    } else {
      state.selections[g.code] = state.selections[g.code]?.code === o.code ? null : o;
    }
    if (g.code === 'frame') sanitize();
    state.status = 'draft';
    render();
    history.replaceState(null, '', `?build=${encodeURIComponent(codeNow())}`);
  }

  /* ---- Saved builds ------------------------------------------------------ */
  function localBuilds() {
    try { return JSON.parse(localStorage.getItem('giant.builds') || '[]'); } catch { return []; }
  }

  function renderSaved() {
    const builds = localBuilds();
    const box = $('#saved-builds');
    if (!box) return;
    box.innerHTML = builds.length ? `<h3 style="font-size:var(--font-size-md);text-transform:uppercase;margin-bottom:var(--space-2)">Saved builds</h3>
      <div class="saved-list">${builds.slice(0, 5).map(b => `
        <div class="saved-item">
          <div><b>${b.name}</b><span class="code">${b.code} · ${formatMoney(b.totalCents || b.total?.totalCents || 0)}</span></div>
          <button class="mini-btn" data-load="${b.code}">Load</button>
        </div>`).join('')}</div>` : '';
    box.querySelectorAll('[data-load]').forEach(btn => btn.addEventListener('click', () => {
      const b = localBuilds().find(x => x.code === btn.dataset.load);
      if (!b) return;
      state.selections = L.resolve(b.payload || b.selections, groups);
      sanitize();
      state.status = 'draft';
      render();
      toast(`已載入 ${b.code}`);
    }));
  }

  async function saveBuild() {
    const totals = compute();
    if (totals.missing.length) return;
    const payload = L.payloadOf(state.selections, groups);
    const record = {
      code: codeNow(),
      name: HY4Flash.nameBuild(state.selections),
      payload,
      totalCents: totals.totalCents,
      total: totals,
      weightG: totals.weightG,
      currency: C.currency,
      createdAt: new Date().toISOString()
    };
    const builds = localBuilds();
    const idx = builds.findIndex(b => b.code === record.code);
    if (idx >= 0) builds[idx] = record; else builds.push(record);
    localStorage.setItem('giant.builds', JSON.stringify(builds));

    const remote = window.GiantApi ? await GiantApi.saveBuild({ payload, name: record.name }) : null;
    state.status = 'saved';
    render();
    renderSaved();
    toast(remote ? `組車 ${record.code} 已寫入 ${remote.source || 'API'}` : `組車 ${record.code} 已存於本機`);
  }

  function addToCart() {
    const totals = compute();
    if (totals.missing.length) return;
    GiantCart.add({
      customBuildCode: codeNow(),
      name: HY4Flash.nameBuild(state.selections),
      image: state.selections.color?.image || state.selections.frame?.image,
      unitPriceCents: totals.totalCents
    });
    toast(`已加入購物車 · ${formatMoney(totals.totalCents)}`);
  }

  /* ---- hy4-flash assistant ---------------------------------------------- */
  function context() {
    const totals = compute();
    return {
      heightCm: Number($('#height-input').value) || undefined,
      style: 'endurance',
      weightG: totals.weightG,
      totalCents: totals.totalCents,
      selections: Object.fromEntries(groups.map(g => [g.code, g.multiple
        ? L.selectedList(state.selections[g.code]).map(o => o.label)
        : state.selections[g.code]?.label || null]))
    };
  }

  function suggestSize() {
    const s = HY4Flash.suggestSize(context());
    if (!s) return setAnswer('請先輸入身高（cm）。', 'hy4-flash/local');
    const target = opt('size', s.code);
    if (target) { state.selections.size = target; state.status = 'draft'; render(); }
    setAnswer(`建議尺寸 ${s.label}。${s.reason}`, s.source);
  }

  async function ask() {
    const q = $('#question-input').value.trim();
    if (!q) return;
    setAnswer('思考中…', HY4Flash.config.model);
    const res = await HY4Flash.ask(q, context());
    setAnswer(res.text, res.source);
  }

  function setAnswer(text, source) {
    $('#assistant-answer').textContent = text;
    $('#assistant-source').textContent = source;
  }

  /* ---- Entry point ------------------------------------------------------- */
  state.selections = defaults();
  const params = new URLSearchParams(location.search);
  const requested = params.get('frame') || '';
  const mapped = ['propel', 'tcr', 'revolt'].find(k => requested.includes(k));
  if (mapped) state.selections.frame = opt('frame', mapped);
  const buildCode = params.get('build');
  if (buildCode) {
    const saved = localBuilds().find(b => b.code === buildCode);
    if (saved) state.selections = L.resolve(saved.payload || saved.selections, groups);
  }
  sanitize();
  render();
  renderSaved();
  GiantCart.init();

  $('#option-groups').addEventListener('click', onOptionClick);
  $('#save-build').addEventListener('click', saveBuild);
  $('#add-build').addEventListener('click', addToCart);
  $('#size-btn').addEventListener('click', suggestSize);
  $('#ask-btn').addEventListener('click', ask);
  $('#question-input').addEventListener('keydown', e => { if (e.key === 'Enter') ask(); });
  $('#nav-toggle').addEventListener('click', () => $('#nav-links').classList.toggle('is-open'));

  if (window.GiantApi) {
    GiantApi.configurator().then(data => {
      if (!data.online || !Array.isArray(data.groups) || !data.groups.length) return;
      groups = data.groups;
      rules = data.rules || rules;
      sanitize();
      render();
      const src = $('#api-source');
      if (src) src.textContent = `option source: ${data.source}`;
    });
  }
})();
