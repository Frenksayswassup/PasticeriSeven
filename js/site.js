// Marketing site: no server. Orders go to the shop's WhatsApp with a pre-written message.
(function () {
  const shop = window.SHOP || {};
  const digits = String(shop.phone || '').replace(/\D/g, '');
  const waLink = (text) => `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  const lek = (n) => `${Math.round(Number(n) || 0).toLocaleString('de-DE')} L`;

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

  // Cake planner: adds up an indicative price and writes the WhatsApp message
  const form = document.querySelector('[data-planner]');
  if (!form) return;
  const date = form.elements.date;
  if (date) {
    const min = new Date(Date.now() + 2 * 864e5);
    date.min = min.toISOString().slice(0, 10);
  }
  const chosen = () => [...form.querySelectorAll('[data-group]')].map((g) => ({
    label: g.dataset.label,
    items: [...g.querySelectorAll('input:checked')],
  }));
  const update = () => {
    const total = chosen().flatMap((g) => g.items).reduce((s, i) => s + Number(i.dataset.price || 0), 0);
    form.querySelector('[data-plan-total]').textContent = lek(total);
    return total;
  };
  form.addEventListener('change', update);
  update();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const lines = ['Përshëndetje! Dua të porosis një tortë:'];
    chosen().forEach((g) => { if (g.items.length) lines.push(`• ${g.label}: ${g.items.map((i) => i.value).join(', ')}`); });
    const msg = form.elements.message.value.trim();
    if (msg) lines.push(`• Mbishkrimi: "${msg}"`);
    if (date && date.value) lines.push(`• Data: ${date.value.split('-').reverse().join('.')}`);
    const notes = form.elements.notes.value.trim();
    if (notes) lines.push(`• Ide: ${notes}`);
    lines.push(`Çmimi orientues: ${lek(update())}`);
    window.open(waLink(lines.join('\n')), '_blank', 'noopener');
  });
})();
