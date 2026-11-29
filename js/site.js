// Marketing site: no server. Orders go to the shop's WhatsApp with a pre-written message (common.js).
(function () {
  const shop = window.SHOP || {};
  const digits = String(shop.phone || '').replace(/\D/g, '');

  // Mobile menu
  const toggle = document.querySelector('.nav-toggle');
  if (toggle) toggle.addEventListener('click', () => {
    const open = document.querySelector('.nav').classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  // Shop details from config.js
  document.querySelectorAll('[data-shop]').forEach((el) => { el.textContent = shop[el.dataset.shop] || el.textContent; });
  document.querySelectorAll('[data-tel]').forEach((a) => { a.href = `tel:+${digits}`; });
  document.querySelectorAll('[data-wa]').forEach((a) => { a.href = waLink(a.dataset.wa); });
  if (shop.hours) document.querySelectorAll('[data-shop-hours]').forEach((el) => { el.hidden = false; });

  // Click a gallery photo to see it big
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-lightbox]');
    if (!a) return;
    e.preventDefault();
    const box = document.createElement('div');
    box.className = 'lightbox';
    const img = document.createElement('img');
    img.src = a.getAttribute('href');
    img.alt = a.querySelector('img')?.alt || '';
    box.appendChild(img);
    box.addEventListener('click', () => box.remove());
    document.body.appendChild(box);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('.lightbox')?.remove(); });
})();
