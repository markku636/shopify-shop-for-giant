/* Storefront shell — rendering + simple interactions.
   Catalog comes from /api/products when online, local catalog.js when offline. */

(function () {
  const C = window.GIANT_CATALOG;
  const $ = s => document.querySelector(s);
  let bikes = C.bikes;
  let categories = C.categories;
  let activeCategory = 'all';
  let lastFocus = null;
  let search = null;

  function toast(message) {
    document.querySelectorAll('.toast').forEach(n => n.remove());
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }
  window.giantToast = toast;

  /* ---- Categories & products -------------------------------------------- */
  function renderCategories() {
    $('#category-grid').innerHTML = categories.map((c, i) => `
      <a class="category-card" href="#bikes" data-category="${c.code}" style="--cat-gradient:${c.gradient}">
        <div class="num">0${i + 1} / ${c.code.toUpperCase()}</div>
        <h3>${c.label}</h3>
        <div class="zh">${c.zh}</div>
      </a>`).join('');
    $('#category-grid').addEventListener('click', e => {
      const card = e.target.closest('.category-card');
      if (!card) return;
      setCategory(card.dataset.category);
      document.getElementById('bikes').scrollIntoView({ behavior: 'smooth' });
    });
  }

  function renderFilters() {
    const items = [{ code: 'all', label: 'All bikes' }, ...categories.map(c => ({ code: c.code, label: c.label }))];
    $('#filters').innerHTML = items.map(i =>
      `<button class="filter ${i.code === activeCategory ? 'is-active' : ''}" data-category="${i.code}" aria-pressed="${i.code === activeCategory}">${i.label}</button>`
    ).join('');
    $('#filters').addEventListener('click', e => {
      const btn = e.target.closest('.filter');
      if (btn) setCategory(btn.dataset.category);
    });
  }

  function setCategory(code) {
    activeCategory = code;
    document.querySelectorAll('.filter').forEach(b => {
      const on = b.dataset.category === code;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    renderProducts();
  }

  function renderProducts() {
    const list = activeCategory === 'all' ? bikes : bikes.filter(b => b.category === activeCategory);
    $('#product-grid').innerHTML = list.length ? list.map(b => `
      <article class="product-card">
        <div class="product-media">
          <img src="${b.image}" alt="${b.name}" loading="lazy" width="400" height="300">
          <span class="facet">${b.badge || 'GIANT'}</span>
        </div>
        <div class="product-body">
          <h3>${b.name}</h3>
          <div class="color">${b.color || ''} · ${b.sku || b.id}</div>
          <div class="product-foot">
            <span class="price">${formatMoney(b.priceCents)}</span>
            ${b.customizable
              ? `<a class="mini-btn" href="./customize.html?frame=${encodeURIComponent(b.id)}">Customize</a>`
              : `<button class="mini-btn" data-add="${b.id}">Add</button>`}
          </div>
        </div>
      </article>`).join('') : '<p class="muted">此分類目前沒有參考車款。</p>';
  }

  function handleProductClick(e) {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    const bike = bikes.find(b => b.id === btn.dataset.add);
    if (!bike) return;
    GiantCart.add({ productId: bike.id, name: bike.name, image: bike.image, unitPriceCents: bike.priceCents });
    toast(`${bike.name} 已加入購物車`);
  }

  /* ---- Accessible quick finder (hy4-flash + local matching) ------------- */
  function buildSearch() {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.id = 'search-overlay';
    overlay.innerHTML = `
      <div class="search-panel" role="dialog" aria-modal="true" aria-label="Find a bike">
        <div class="search-head">
          <span aria-hidden="true">⌕</span>
          <input id="search-input" type="search" placeholder="想找哪一種車？aero road、gravel、e-bike、Talon…" aria-label="Search bikes" autocomplete="off">
          <button class="close" id="search-close" aria-label="Close search">✕</button>
        </div>
        <div class="search-results" id="search-results" role="listbox" aria-label="Search results"></div>
        <div class="search-foot" id="search-foot">↑↓ 選擇 · Enter 前往 · Esc 關閉 · hy4-flash simple feature</div>
      </div>`;
    document.body.appendChild(overlay);
    const input = overlay.querySelector('#search-input');
    const results = overlay.querySelector('#search-results');
    const foot = overlay.querySelector('#search-foot');
    search = { overlay, input, results, foot, matches: [], index: 0 };

    overlay.addEventListener('click', e => { if (e.target === overlay) closeSearch(); });
    overlay.querySelector('#search-close').addEventListener('click', closeSearch);
    document.addEventListener('keydown', e => {
      if (!search.overlay.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeSearch();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!search.matches.length) return;
        search.index = Math.max(0, Math.min(search.matches.length - 1, search.index + (e.key === 'ArrowDown' ? 1 : -1)));
        paintFocus();
      }
      if (e.key === 'Enter') { e.preventDefault(); choose(search.matches[search.index]); }
    });
    input.addEventListener('input', () => { search.index = 0; updateSearch(input.value); });
  }

  function paintFocus() {
    search.results.querySelectorAll('.search-result').forEach((el, i) => el.classList.toggle('is-focused', i === search.index));
    search.results.children[search.index]?.scrollIntoView({ block: 'nearest' });
  }

  function localMatches(q) {
    const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return bikes.map(b => {
      const hay = [b.name, b.category, b.color, b.badge, b.sku].join(' ').toLowerCase();
      return { bike: b, score: words.reduce((n, w) => n + (hay.includes(w) ? 2 : 0), 0) };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 6).map(x => x.bike);
  }

  async function updateSearch(q) {
    const list = localMatches(q);
    search.matches = list;
    paintResults(list, null);
    if (!q.trim()) { search.foot.textContent = '↑↓ 選擇 · Enter 前往 · Esc 關閉 · hy4-flash simple feature'; return; }
    const { bike, source } = await HY4Flash.findBike(q, bikes);
    if (bike && !list.includes(bike)) search.matches = [bike, ...list].slice(0, 6);
    if (search.input.value === q) {
      paintResults(search.matches, source);
      search.foot.textContent = source.startsWith('hy4-flash') && !source.endsWith('local')
        ? `${source} · 已推薦符合車款` : '本地關鍵字比對 · 設定金鑰後由 hy4-flash 推薦';
    }
  }

  function paintResults(list, source) {
    search.results.innerHTML = list.length ? list.map((b, i) => `
      <button class="search-result ${i === search.index ? 'is-focused' : ''}" role="option" aria-selected="${i === search.index}" data-idx="${i}">
        <img src="${b.image}" alt="" loading="lazy" width="64" height="48">
        <span class="meta"><b>${b.name}${i === 0 && source && !source.endsWith('local') ? ' · hy4-flash' : ''}</b><small>${b.category} · ${b.color || ''}</small></span>
        <span class="price">${formatMoney(b.priceCents)}</span>
      </button>`).join('') : '<div class="search-empty">沒有符合的車款，試試其他關鍵字。</div>';
    search.results.querySelectorAll('[data-idx]').forEach(el =>
      el.addEventListener('click', () => choose(search.matches[Number(el.dataset.idx)])));
  }

  function choose(bike) {
    if (!bike) return;
    closeSearch();
    setCategory(bike.category);
    document.getElementById('bikes').scrollIntoView({ behavior: 'smooth' });
    toast(`${bike.name} · ${formatMoney(bike.priceCents)}`);
  }

  function openSearch() {
    lastFocus = document.activeElement;
    search.overlay.classList.add('is-open');
    search.input.value = '';
    search.matches = [];
    paintResults([], null);
    search.input.focus();
  }

  function closeSearch() {
    search.overlay.classList.remove('is-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---- Init -------------------------------------------------------------- */
  renderCategories();
  renderFilters();
  renderProducts();
  GiantCart.init();
  buildSearch();
  $('#product-grid').addEventListener('click', handleProductClick);
  $('#search-btn').addEventListener('click', openSearch);
  $('#nav-toggle').addEventListener('click', () => $('#nav-links').classList.toggle('is-open'));

  /* Hydrate from the API when available; the local catalog is the fallback. */
  if (window.GiantApi) {
    GiantApi.products().then(data => {
      if (!data.online || !Array.isArray(data.products) || !data.products.length) return;
      bikes = data.products;
      renderProducts();
    });
  }
})();
