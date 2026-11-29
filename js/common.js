// Helpers shared by every page and by the 3D cake studio (loaded before the studio scripts):
// prices, messages and the cart. No server: the cart lives in this browser and the order is sent on WhatsApp.
(function () {
  const shop = window.SHOP || {};
  const digits = String(shop.phone || '').replace(/\D/g, '');
  const KEY = 'seven_static_cart_v1';

  window.lek = (n) => `${Math.round(Number(n) || 0).toLocaleString('de-DE')} L`;
  window.waLink = (text) => `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;

  window.toast = function (html) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.innerHTML = html;
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 4200);
  };

  const Cart = {
    items() {
      try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
    },
    save(items) {
      try { localStorage.setItem(KEY, JSON.stringify(items)); }
      catch { toast('⚠️ Shporta nuk u ruajt. Provoni pa "private mode".'); }
      Cart.updateBadge();
    },
    // product: { id, name, price, unit, image }
    addProduct(p, qty = 1) {
      const items = Cart.items();
      const found = items.find((i) => i.type === 'product' && i.id === p.id);
      if (found) found.qty = Math.min(50, found.qty + qty);
      else items.push({ type: 'product', id: p.id, name: p.name, price: p.price, unit: p.unit, image: p.image, qty });
      Cart.save(items);
    },
    // s = the 3D studio's state(): the design written out line by line + its price
    addCake(s) {
      const details = s.lines.map(([k, v]) => `${k}: ${v}`);
      if (s.frostMeta.colorable !== false && s.design.color) details.push(`Ngjyra e veshjes: ${s.design.color}`);
      if (s.hasTheme && s.design.themeNote) details.push(`Personazhi: ${s.design.themeNote}`);
      if (s.hasTheme && s.design.themeColor) details.push(`Ngjyra e temës: ${s.design.themeColor}`);
      if (s.message) details.push(`Mbishkrimi: "${s.message}"${s.design.textColor ? ` (ngjyra ${s.design.textColor})` : ''}`);
      if (s.usePhoto) details.push(`Foto e personazhit${s.design.photoName ? ` (${s.design.photoName})` : ''}: e dërgoj në WhatsApp`);
      // the photo itself is too big to keep in the cart; the thumbnail is drawn without it
      const preview = { ...s.preview, photoUrl: null, figureGlb: null, figurePng: null };
      const items = Cart.items();
      items.push({ type: 'cake', name: 'Tortë e personalizuar', price: s.total, unit: 'tortë', details, preview, photo: !!s.usePhoto, qty: 1 });
      Cart.save(items);
    },
    setQty(index, qty) {
      const items = Cart.items();
      if (!items[index]) return;
      items[index].qty = Math.max(1, Math.min(50, qty));
      Cart.save(items);
    },
    remove(index) {
      const items = Cart.items();
      items.splice(index, 1);
      Cart.save(items);
    },
    clear() { Cart.save([]); },
    count() { return Cart.items().reduce((s, i) => s + i.qty, 0); },
    subtotal() { return Cart.items().reduce((s, i) => s + i.price * i.qty, 0); },
    updateBadge() {
      document.querySelectorAll('[data-cart-count]').forEach((el) => {
        const n = Cart.count();
        el.textContent = n || '';
        el.dataset.n = n;
      });
    },
  };
  window.Cart = Cart;

  document.addEventListener('DOMContentLoaded', () => {
    Cart.updateBadge();

    // Quantity steppers (+ / −) anywhere on the page
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-step]');
      if (!btn) return;
      const input = btn.parentElement.querySelector('input');
      input.value = Math.max(1, Math.min(50, (parseInt(input.value, 10) || 1) + Number(btn.dataset.step)));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // "Shto" buttons on the menu
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-product]');
      if (!btn) return;
      const card = btn.closest('[data-product]');
      let p;
      try { p = JSON.parse(card.dataset.product); } catch { return; }
      const qty = parseInt(card.querySelector('input')?.value, 10) || 1;
      Cart.addProduct(p, qty);
      toast(`✓ ${p.name.replace(/[<>&]/g, '')} u shtua në shportë <a href="shporta.html">Shiko shportën →</a>`);
    });
  });
})();
