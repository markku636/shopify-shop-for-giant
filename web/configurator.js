/* Custom bike configurator.
   Mirrors db/schema.sql: customization_group / customization_option /
   option_compatibility / custom_build. Simple interactions (naming, spec copy,
   size hints, ride-match answers, product finder) go through hy4-flash. */

(function () {
  const C = window.GIANT_CATALOG;
  const $ = s => document.querySelector(s);
  const groupBy = code => C.groups.find(g => g.code === code);
  const opt = (code, optionCode) => groupBy(code)?.options.find(o => o.code === optionCode);

  const state = { selections: {}, status: 'draft' };

  function toast(message) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function lockedReason(group) {
    const frame = state.selections.frame;
    if (!frame) return null;
    const rule = C.rules.find(r => r.when === `frame:${frame.code}` && r.rejectGroups.includes(group.code));
    return rule ? rule.reason : null;
  }

  function isOptionAvailable(group, option) {
    return !(option.requires && state.selections.frame && !option.requires.includes(state.selections.frame.code));
  }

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

  function sanitize() {
    C.groups.forEach(g => {
      if (lockedReason(g)) { state.selections[g.code] = g.multiple ? [] : null; return; }
      if (g.multiple) {
        state.selections[g.code] = (state.selections[g.code] || []).filter(o => isOptionAvailable(g, o));
      } else {
        const cur = state.selections[g.code];
        if (!cur || !isOptionAvailable(g, cur)) {
          state.selections[g.code] = g.required ? g.options.find(o => isOptionAvailable(g, o)) || null : null;
        }
      }
    });
  }

  function selectedFlat() {
    return C.groups.flatMap(g => {
      const v = state.selections[g.code];
      return g.multiple ? (v || []) : (v ? [v] : []);
    });
  }

  function compute() {
    const s = state.selections;
    const baseCents = s.frame?.priceCents || 0;
    const extras = selectedFlat().filter(o => o !== s.frame);
    const extrasCents = extras.reduce((n, o) => n + o.priceCents, 0);
    const weightG = selectedFlat().reduce((n, o) => n + (o.weightG || 0), 0);
    const missing = C.groups.filter(g => g.required && !lockedReason(g) && (g.multiple ? !(state.selections[g.code] || []).length : !state.selections[g.code]));
    return { baseCents, extrasCents, totalCents: baseCents + extrasCents, weightG, missing };
  }

  function renderGroups() {
    $('#option-groups').innerHTML = C.groups.map((g, i) => {
      const locked = lockedReason(g);
      const cur = state.selections[g.code];
      const body = g.code === 'color'
        ? `<div class="swatch-row">${g.options.map(o => {
            const available = isOptionAvailable(g, o);
            const selected = cur?.code === o.code;
            return `<button class="swatch-btn ${selected ? 'is-selected' : ''} ${!available || locked ? 'is-disabled' : ''}" data-group="${g.code}" data-option="${o.code}" ${!available || locked ? 'disabled' : ''} title="${HY4Flash.describe(o)}">
              <span class="dot" style="--swatch:${o.swatch}"></span>
              <span class="cap">${o.label}<small>${o.zh}</small></span>
            </button>`;
          }).join('')}</div>`
        : `<div class="group-body">${g.options.map(o => {
            const available = isOptionAvailable(g, o);
            const selected = g.multiple ? (cur || []).some(x => x.code === o.code) : cur?.code === o.code;
            return `<button class="option ${selected ? 'is-selected' : ''} ${!available || locked ? 'is-disabled' : ''}" data-group="${g.code}" data-option="${o.code}" ${!available || locked ? 'disabled' : ''} title="${HY4Flash.describe(o)}">
              <span class="label">${o.label}</span><span class="zh">${o.zh}</span>
              <span class="delta">${o.priceCents ? (o.priceCents > 0 ? '+' : '') + formatMoney(o.priceCents) : 'Included'}${o.weightG ? ' · ' + (o.weightG > 0 ? '+' : '') + o.weightG + 'g' : ''}</span>
            </button>`;
          }).join('')}</div>`;

      return `<section class="option-group">
        <div class="group-head">
          <div><span class="idx">0${i + 1}</span> <h3 style="display:inline">${g.label}</h3> <span class="zh">${g.zh}</span></div>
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
    C.groups.filter(g => g.code !== 'frame').forEach(g => {
      if (lockedReason(g)) return;
      const v = state.selections[g.code];
      const list = g.multiple ? (v || []) : (v ? [v] : []);
      if (!list.length) return;
      const delta = list.reduce((n, o) => n + o.priceCents, 0);
      lines.push(`<div class="summary-line"><span>${g.label} · ${list.map(o => o.label).join(', ')}</span><b>${delta ? '+' + formatMoney(delta) : 'Included'}</b></div>`);
    });
    lines.push(`<div class="summary-line"><span>Estimated weight</span><b>${(totals.weightG / 1000).toFixed(2)} kg</b></div>`);
    lines.push(`<div class="summary-line"><span>Build code</span><b>${HY4Flash.buildCode(state.selections)}</b></div>`);
    $('#summary-lines').innerHTML = lines.join('');
    $('#summary-total').textContent = formatMoney(totals.totalCents);
  }

  function renderPreview(totals) {
    const s = state.selections;
    const img = s.color?.image || s.frame?.image || '';
    const el = $('#preview-img');
    if (el.getAttribute('src') !== img) {
      el.style.opacity = '0';
      setTimeout(() => { el.src = img; el.alt = s.frame?.label || 'Custom bike'; el.style.opacity = '1'; }, 120);
    }
    $('#build-name').textContent = HY4Flash.nameBuild(s);
    $('#build-code').textContent = HY4Flash.buildCode(s);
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
      const i = list.findIndex(x => x.code === o.code);
      state.selections[g.code] = i >= 0 ? list.filter(x => x.code !== o.code) : [...list, o];
    } else {
      state.selections[g.code] = state.selections[g.code]?.code === o.code ? null : o;
    }
    if (g.code === 'frame') sanitize();
    state.status = 'draft';
    render();
  }

  function saveBuild() {
    const totals = compute();
    if (totals.missing.length) return;
    const record = {
      code: HY4Flash.buildCode(state.selections),
      name: HY4Flash.nameBuild(state.selections),
      totalCents: totals.totalCents,
      weightG: totals.weightG,
      currency: C.currency,
      selections: Object.fromEntries(C.groups.map(g => [g.code, g.multiple
        ? (state.selections[g.code] || []).map(o => o.code)
        : state.selections[g.code]?.code || null])),
      createdAt: new Date().toISOString()
    };
    const builds = JSON.parse(localStorage.getItem('giant.builds') || '[]');
    const idx = builds.findIndex(b => b.code === record.code);
    if (idx >= 0) builds[idx] = record; else builds.push(record);
    localStorage.setItem('giant.builds', JSON.stringify(builds));
    state.status = 'saved';
    render();
    toast(`組車 ${record.code} 已儲存（對應 PostgreSQL custom_build）`);
  }

  function addToCart() {
    const totals = compute();
    if (totals.missing.length) return;
    const n = Number(localStorage.getItem('giant.cart') || 0) + 1;
    localStorage.setItem('giant.cart', String(n));
    $('#cart-count').textContent = String(n);
    toast(`已加入購物車 · ${formatMoney(totals.totalCents)}`);
  }

  function context() {
    const totals = compute();
    const heightCm = Number($('#height-input').value) || undefined;
    return {
      heightCm,
      style: 'endurance',
      weightG: totals.weightG,
      totalCents: totals.totalCents,
      selections: Object.fromEntries(C.groups.map(g => [g.code, g.multiple
        ? (state.selections[g.code] || []).map(o => o.label)
        : state.selections[g.code]?.label || null]))
    };
  }

  async function suggestSize() {
    const ctx = context();
    const s = HY4Flash.suggestSize(ctx);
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

  /* Entry point */
  state.selections = defaults();
  const params = new URLSearchParams(location.search);
  const requested = params.get('frame') || '';
  const mapped = ['propel', 'tcr', 'revolt'].find(k => requested.includes(k));
  if (mapped) state.selections.frame = opt('frame', mapped);
  sanitize();
  render();
  $('#cart-count').textContent = localStorage.getItem('giant.cart') || '0';

  $('#option-groups').addEventListener('click', onOptionClick);
  $('#save-build').addEventListener('click', saveBuild);
  $('#add-build').addEventListener('click', addToCart);
  $('#size-btn').addEventListener('click', suggestSize);
  $('#ask-btn').addEventListener('click', ask);
  $('#question-input').addEventListener('keydown', e => { if (e.key === 'Enter') ask(); });
  $('#cart-btn').addEventListener('click', () => toast(`購物車 ${localStorage.getItem('giant.cart') || 0} 項 · 已存 ${JSON.parse(localStorage.getItem('giant.builds') || '[]').length} 組車`));
  $('#nav-toggle').addEventListener('click', () => $('#nav-links').classList.toggle('is-open'));
})();
