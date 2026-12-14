/* Shared cart drawer. Persists to localStorage, validates totals against the
 * /api/cart/summary endpoint when online, and keeps keyboard/AT users in the loop.
 */
const GiantCart = (() => {
  const KEY = 'giant.cartItems';
  let items = [];
  let lastFocus = null;
  let nodes = null;

  function load() {
    try { items = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { items = []; }
    if (!Array.isArray(items)) items = [];
  }
  function persist() { localStorage.setItem(KEY, JSON.stringify(items)); }

  function buildDom() {
    const backdrop = document.createElement('div');
    backdrop.className = 'drawer-backdrop';
    backdrop.id = 'cart-backdrop';
    const drawer = document.createElement('aside');
    drawer.className = 'drawer';
    drawer.id = 'cart-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', 'Shopping cart');
    drawer.innerHTML = `
      <div class="drawer-head">
        <h3>Your cart</h3>
        <button class="icon-btn" id="cart-close" aria-label="Close cart">✕</button>
      </div>
      <div class="drawer-body" id="cart-body" aria-live="polite"></div>
      <div class="drawer-foot">
        <div class="drawer-total"><span class="eyebrow" style="margin:0">Total</span><span class="price" id="cart-total">$0</span></div>
        <button class="btn btn-primary btn-block" id="cart-checkout">Checkout</button>
        <p class="drawer-note" id="cart-note">Prototype: checkout is not connected to a payment provider.</p>
      </div>`;
    document.body.append(backdrop, drawer);
    nodes = { backdrop, drawer, body: drawer.querySelector('#cart-body'), total: drawer.querySelector('#cart-total'), note: drawer.querySelector('#cart-note') };
    drawer.querySelector('#cart-close').addEventListener('click', close);
    backdrop.addEventListener('click', close);
    drawer.querySelector('#cart-checkout').addEventListener('click', () => {
      nodes.note.textContent = '結帳流程待接金流；組車與購物車資料已可寫入 PostgreSQL。';
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nodes.drawer.classList.contains('is-open')) close();
    });
    drawer.addEventListener('click', e => {
      const btn = e.target.closest('[data-qty]');
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      const delta = Number(btn.dataset.qty);
      items[idx].quantity = Math.max(0, items[idx].quantity + delta);
      items = items.filter(i => i.quantity > 0);
      persist();
      render();
    });
  }

  function count() { return items.reduce((n, i) => n + i.quantity, 0); }

  function updateBadges() {
    document.querySelectorAll('.cart-count').forEach(el => { el.textContent = String(count()); });
  }

  function localTotal() { return items.reduce((n, i) => n + i.unitPriceCents * i.quantity, 0); }

  function render() {
    if (!nodes) return;
    nodes.body.innerHTML = items.length ? items.map((i, idx) => `
      <div class="drawer-item">
        ${i.image ? `<img src="${i.image}" alt="" loading="lazy" width="72" height="56">` : ''}
        <div class="info">
          <b>${i.name}</b>
          <small>${i.customBuildCode || i.productId || ''} · ${formatMoney(i.unitPriceCents)}</small>
          <div class="qty">
            <button data-idx="${idx}" data-qty="-1" aria-label="Decrease quantity">−</button>
            <span>${i.quantity}</span>
            <button data-idx="${idx}" data-qty="1" aria-label="Increase quantity">+</button>
          </div>
        </div>
      </div>`).join('') : '<p class="muted small">購物車是空的。</p>';
    nodes.total.textContent = formatMoney(localTotal());
    updateBadges();

    if (window.GiantApi && items.length) {
      GiantApi.cartSummary(items).then(data => {
        if (data && data.online && typeof data.totalCents === 'number') {
          nodes.total.textContent = formatMoney(data.totalCents);
          nodes.note.textContent = `金額由 ${data.source} 驗證 · ${data.currency}`;
        }
      });
    }
  }

  function open() {
    if (!nodes) return;
    lastFocus = document.activeElement;
    nodes.backdrop.classList.add('is-open');
    nodes.drawer.classList.add('is-open');
    nodes.drawer.querySelector('#cart-close').focus();
    render();
  }

  function close() {
    if (!nodes) return;
    nodes.backdrop.classList.remove('is-open');
    nodes.drawer.classList.remove('is-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function add(item) {
    const key = item.customBuildCode || item.productId || item.name;
    const found = items.find(i => (i.customBuildCode || i.productId || i.name) === key);
    if (found) found.quantity += item.quantity || 1;
    else items.push({ quantity: 1, ...item });
    persist();
    render();
    return count();
  }

  function init() {
    load();
    buildDom();
    updateBadges();
    document.querySelectorAll('#cart-btn').forEach(btn => btn.addEventListener('click', open));
  }

  return { init, add, open, close, count, updateBadges };
})();

window.GiantCart = GiantCart;
