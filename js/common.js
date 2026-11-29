// Helpers shared by every page and by the 3D cake studio (loaded before the studio scripts)
(function () {
  const shop = window.SHOP || {};
  const digits = String(shop.phone || '').replace(/\D/g, '');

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

  // 3D studio "Porosit në WhatsApp": the whole design written out as a message to the shop
  window.orderCake = function (s) {
    const lines = ['Përshëndetje! Dua të porosis këtë tortë (nga krijuesi 3D në faqe):'];
    s.lines.forEach(([k, v]) => lines.push(`• ${k}: ${v}`));
    if (s.frostMeta.colorable !== false && s.design.color) lines.push(`• Ngjyra e veshjes: ${s.design.color}`);
    if (s.hasTheme && s.design.themeNote) lines.push(`• Personazhi: ${s.design.themeNote}`);
    if (s.hasTheme && s.design.themeColor) lines.push(`• Ngjyra e temës: ${s.design.themeColor}`);
    if (s.message) lines.push(`• Mbishkrimi: "${s.message}"${s.design.textColor ? ` (ngjyra ${s.design.textColor})` : ''}`);
    if (s.usePhoto) lines.push(`• Personazhi mbi tortë${s.design.photoName ? `: ${s.design.photoName}` : ''} (po ju dërgoj foton)`);
    lines.push(`Çmimi orientues: ${lek(s.total)}`);
    lines.push('Data e festës: ');
    window.open(waLink(lines.join('\n')), '_blank', 'noopener');
    toast(s.usePhoto ? '💬 Dërgoje mesazhin, pastaj na dërgo edhe foton e personazhit.' : '💬 Shkruaj datën e festës dhe dërgoje mesazhin!');
  };
})();
