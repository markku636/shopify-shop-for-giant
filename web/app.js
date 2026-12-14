/* Storefront shell — rendering + simple interactions.
   Catalog data stands in for the PostgreSQL-backed catalog domain. */

(function () {
  const C = window.GIANT_CATALOG;
  const $ = s => document.querySelector(s);
  let activeCategory = 'all';

  function toast(message) {
    document.querySelectorAll('.toast').forEach(n => n.remove());
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }
  window.giantToast = toast;

  function renderCategories() {
    $('#category-grid').innerHTML = C.categories.map((c, i) => `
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
    const items = [{ code: 'all', label: 'All bikes' }, ...C.categories.map(c => ({ code: c.code, label: c.label }))];
    $('#filters').innerHTML = items.map(i =>
      `<button class="filter ${i.code === activeCategory ? 'is-active' : ''}" data-category="${i.code}">${i.label}</button>`
    ).join('');
    $('#filters').addEventListener('click', e => {
      const btn = e.target.closest('.filter');
      if (btn) setCategory(btn.dataset.category);
    });
  }

  function setCategory(code) {
    activeCategory = code;
    document.querySelectorAll('.filter').forEach(b => b.classList.toggle('is-active', b.dataset.category === code));
    renderProducts();
  }

  function renderProducts() {
    const list = activeCategory === 'all' ? C.bikes : C.bikes.filter(b => b.category === activeCategory);
    $('#product-grid').innerHTML = list.length ? list.map(b => `
      <article class="product-card">
        <div class="product-media">
          <img src="${b.image}" alt="${b.name}" loading="lazy">
          <span class="facet">${b.badge}</span>
        </div>
        <div class="product-body">
          <h3>${b.name}</h3>
          <div class="color">${b.color} · ${b.sku}</div>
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
    const bike = C.bikes.find(b => b.id === btn.dataset.add);
    const n = Number(localStorage.getItem('giant.cart') || 0) + 1;
    localStorage.setItem('giant.cart', String(n));
    updateCart();
    toast(`${bike.name} 已加入購物車`);
  }

  function updateCart() {
    const n = Number(localStorage.getItem('giant.cart') || 0);
    $('#cart-count').textContent = String(n);
  }

  /* Simple feature: quick finder, hy4-flash with a deterministic local path. */
  async function quickFind() {
    const q = window.prompt('想找哪一種車？例如：aero road、gravel、e-bike、Talon');
    if (!q) return;
    const { bike, source } = await HY4Flash.findBike(q, C.bikes);
    if (!bike) return toast('找不到符合的車款，試試其他關鍵字。');
    setCategory(bike.category);
    document.getElementById('bikes').scrollIntoView({ behavior: 'smooth' });
    toast(`${bike.name} · ${formatMoney(bike.priceCents)}（${source}）`);
  }

  renderCategories();
  renderFilters();
  renderProducts();
  updateCart();
  $('#product-grid').addEventListener('click', handleProductClick);

  $('#search-btn').addEventListener('click', quickFind);
  $('#cart-btn').addEventListener('click', () => toast(`購物車目前有 ${localStorage.getItem('giant.cart') || 0} 項商品`));
  $('#nav-toggle').addEventListener('click', () => $('#nav-links').classList.toggle('is-open'));
})();
