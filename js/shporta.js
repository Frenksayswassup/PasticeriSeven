/* Cart page: the items, the customer's details, and "Dërgo porosinë" which writes the whole order
   into a WhatsApp message to the shop (no server). */
(function () {
  const shop = window.SHOP || {};
  const FEE = Number(shop.deliveryFee ?? 200);
  const FREE_FROM = Number(shop.freeDeliveryFrom ?? 3000);
  const LEAD_DAYS = Number(shop.cakeLeadDays ?? 2);
  const form = document.getElementById('order');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const show = (id, on) => document.getElementById(id)?.classList.toggle('hidden', !on);
  const isoDay = (offset) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const hasCake = () => Cart.items().some((i) => i.type === 'cake');
  const delivery = () => form.elements.fulfillment.value === 'delivery';
  const fee = () => (delivery() && Cart.subtotal() < FREE_FROM ? FEE : 0);

  function render() {
    const items = Cart.items();
    if (!items.length) { show('cart-empty', !document.getElementById('order-sent').offsetParent); show('order', false); return; }
    show('cart-empty', false); show('order-sent', false); show('order', true);

    document.getElementById('cart-lines').innerHTML = items.map((item, i) => {
      let thumb = '🍰';
      if (item.type === 'cake' && item.preview && window.CakeRender) thumb = CakeRender.renderCake(item.preview);
      else if (item.image && /^img\//.test(item.image)) thumb = `<img src="${esc(item.image)}" alt="" loading="lazy">`;
      return `<div class="cart-item">
        <div class="cart-thumb">${thumb}</div>
        <div>
          <h4>${esc(item.name)}</h4>
          <span class="small muted">${lek(item.price)} / ${esc(item.unit)}</span>
          ${item.details?.length ? `<ul>${item.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
        </div>
        <div class="right">
          <b>${lek(item.price * item.qty)}</b>
          <div class="qty"><button type="button" data-step="-1" aria-label="Më pak">−</button>
            <input type="number" min="1" max="50" value="${item.qty}" data-index="${i}" aria-label="Sasia">
            <button type="button" data-step="1" aria-label="Më shumë">+</button></div>
          <button type="button" class="link-btn" data-remove="${i}">Hiq</button>
        </div>
      </div>`;
    }).join('');

    // custom cakes need a few days' notice
    const min = isoDay(hasCake() ? LEAD_DAYS : 0);
    form.elements.wantedDate.min = min;
    if (!form.elements.wantedDate.value || form.elements.wantedDate.value < min) form.elements.wantedDate.value = min;
    show('cake-note', hasCake());
    totals();
  }

  function totals() {
    const sub = Cart.subtotal();
    document.getElementById('subtotal').textContent = lek(sub);
    document.getElementById('fee').textContent = delivery() ? (fee() ? lek(fee()) : 'Falas') : '—';
    document.getElementById('grand').textContent = lek(sub + fee());
    show('address-field', delivery());
  }

  function error(msg) {
    const el = document.getElementById('form-error');
    el.textContent = msg; show('form-error', !!msg);
    if (msg) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function orderMessage() {
    const f = form.elements;
    const date = f.wantedDate.value.split('-').reverse().join('.');
    const lines = ['🧾 POROSI E RE nga faqja', '',
      `👤 ${f.name.value.trim()}`,
      `📞 ${f.phone.value.trim()}`,
      delivery() ? `🚗 Dërgesë: ${f.address.value.trim()}` : `🏪 E marr vetë në dyqan`,
      `📅 ${date}${f.wantedTime.value ? `, ora ${f.wantedTime.value}` : ''}`, ''];
    Cart.items().forEach((item, i) => {
      lines.push(`${i + 1}) ${item.qty} × ${item.name} = ${lek(item.price * item.qty)}`);
      (item.details || []).forEach((d) => lines.push(`   • ${d}`));
    });
    lines.push('', `Nëntotali: ${lek(Cart.subtotal())}`);
    if (delivery()) lines.push(`Dërgesa: ${fee() ? lek(fee()) : 'Falas'}`);
    lines.push(`*TOTALI: ${lek(Cart.subtotal() + fee())}*`);
    if (f.notes.value.trim()) lines.push('', `📝 ${f.notes.value.trim()}`);
    return lines.join('\n');
  }

  document.addEventListener('change', (e) => {
    if (e.target.matches('#cart-lines input[data-index]')) {
      Cart.setQty(Number(e.target.dataset.index), parseInt(e.target.value, 10) || 1);
      render();
    } else if (e.target.name === 'fulfillment') totals();
  });
  document.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) { Cart.remove(Number(rm.dataset.remove)); render(); }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    error('');
    const f = form.elements;
    if (f.name.value.trim().length < 2) return error('Ju lutem shkruani emrin.');
    if (!/^\+?\d{8,15}$/.test(f.phone.value.replace(/[\s-]/g, ''))) return error('Numri i telefonit nuk është i saktë.');
    if (delivery() && f.address.value.trim().length < 5) return error('Ju lutem shkruani adresën e dërgesës.');
    if (!f.wantedDate.value || f.wantedDate.value < f.wantedDate.min) {
      return error(hasCake() ? `Tortat e personalizuara porositen të paktën ${LEAD_DAYS} ditë përpara.` : 'Zgjidhni një datë të vlefshme.');
    }
    const link = waLink(orderMessage());
    const hadPhoto = Cart.items().some((i) => i.photo);
    try { localStorage.setItem('seven_customer', JSON.stringify({ name: f.name.value.trim(), phone: f.phone.value.trim(), address: f.address.value.trim() })); } catch { /* ignore */ }
    const win = window.open(link, '_blank', 'noopener');
    if (!win) window.location.href = link; // pop-up blocked (some phones): open WhatsApp in this tab
    Cart.clear();
    document.getElementById('wa-again').href = link;
    show('order', false); show('cart-empty', false); show('order-sent', true);
    if (hadPhoto) toast('📷 Mos harroni të na dërgoni edhe foton e personazhit në WhatsApp.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // remember the customer for next time
  try {
    const saved = JSON.parse(localStorage.getItem('seven_customer') || '{}');
    ['name', 'phone', 'address'].forEach((k) => { if (saved[k]) form.elements[k].value = saved[k]; });
  } catch { /* ignore */ }
  render();
})();
