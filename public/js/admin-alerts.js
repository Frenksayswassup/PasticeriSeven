/* Admin panel: live alerts for new orders.
   Every admin page polls /admin/api/orders/latest. When a new order arrives it plays a sound,
   shows a pop-up in the page, a desktop notification (if allowed) and updates the badge on "Porositë". */
(function () {
  const KEY = 'seven_last_order_id';
  const POLL_MS = 15000;
  const lek = (n) => `${Math.round(Number(n) || 0).toLocaleString('de-DE')} L`;
  const baseTitle = document.title;
  let audioCtx = null;

  // ---------- UI pieces ----------
  const ordersLink = document.querySelector('.sidebar a.nav-item[href="/admin/porosite"]');
  const badge = document.createElement('span');
  badge.className = 'nav-badge hidden';
  if (ordersLink) ordersLink.appendChild(badge);

  const stack = document.createElement('div');
  stack.className = 'toast-stack';
  stack.setAttribute('aria-live', 'polite');
  document.body.appendChild(stack);

  const bell = document.getElementById('notif-enable');
  function refreshBell() {
    if (!bell) return;
    const supported = 'Notification' in window;
    const granted = supported && Notification.permission === 'granted';
    bell.classList.toggle('hidden', granted && audioCtx);
    bell.textContent = !supported ? '🔔 Njoftimet: vetëm brenda faqes'
      : Notification.permission === 'denied' ? '🔕 Njoftimet janë bllokuar në shfletues'
      : granted ? '🔔 Aktivizo zërin' : '🔔 Aktivizo njoftimet';
  }
  if (bell) {
    bell.addEventListener('click', async () => {
      unlockAudio();
      if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
      beep();
      refreshBell();
    });
  }
  // Browsers only allow sound after the user has clicked somewhere on the page
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  refreshBell();

  function unlockAudio() {
    if (audioCtx) return;
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { audioCtx = null; }
    refreshBell();
  }

  function beep() {
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    [880, 1320].forEach((freq, i) => { // a short two-note "ding-dong"
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = 'sine'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.25, t + i * 0.18 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.45);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t + i * 0.18); osc.stop(t + i * 0.18 + 0.5);
    });
  }

  function toast(title, text, href) {
    const el = document.createElement(href ? 'a' : 'div');
    el.className = 'toast';
    if (href) el.href = href;
    const b = document.createElement('b'); b.textContent = title;
    const s = document.createElement('span'); s.textContent = text;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'toast-x'; x.textContent = '×'; x.setAttribute('aria-label', 'Mbyll');
    x.addEventListener('click', (e) => { e.preventDefault(); el.remove(); });
    el.append(b, s, x);
    stack.prepend(el);
    setTimeout(() => el.remove(), 60000);
  }

  function desktopNotify(order) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const n = new Notification(`🛎️ Porosi e re · ${lek(order.total)}`, {
      body: `${order.customer_name} · ${order.order_code}${order.fulfillment === 'delivery' ? ' · Dërgesë' : ''}`,
      tag: order.order_code, // the same order never shows twice, even with several tabs open
    });
    n.onclick = () => { window.focus(); location.href = `/admin/porosite/${order.id}`; };
  }

  function setBadge(count) {
    badge.textContent = count;
    badge.classList.toggle('hidden', !count);
    document.title = count ? `(${count}) ${baseTitle}` : baseTitle;
  }

  // ---------- Polling ----------
  let lastSeen = Number(localStorage.getItem(KEY)) || 0;

  async function poll() {
    try {
      const res = await fetch(`/admin/api/orders/latest?since=${lastSeen}`, { headers: { Accept: 'application/json' } });
      if (res.status === 401) return location.assign('/admin/login');
      if (!res.ok) return;
      const data = await res.json();
      setBadge(data.newCount);

      if (!lastSeen) { lastSeen = data.maxId; localStorage.setItem(KEY, lastSeen); return; } // first visit: start from now
      // another open tab may have announced these already
      const shared = Number(localStorage.getItem(KEY)) || 0;
      const fresh = data.orders.filter((o) => o.id > Math.max(lastSeen, shared));
      lastSeen = Math.max(lastSeen, shared, data.maxId);
      localStorage.setItem(KEY, lastSeen);
      if (!fresh.length) return;

      beep();
      fresh.slice().reverse().forEach((o) => {
        toast(`🛎️ Porosi e re · ${lek(o.total)}`, `${o.customer_name} · ${o.order_code}`, `/admin/porosite/${o.id}`);
        desktopNotify(o);
      });
      // on lists/dashboards offer a refresh (not automatic, so a search being typed isn't lost)
      if (/^\/admin\/?$|^\/admin\/porosite\/?$|^\/admin\/raport/.test(location.pathname) && !stack.querySelector('.toast-refresh')) {
        toast('🔄 Rifresko faqen', 'për të parë porosinë e re në listë', location.pathname + location.search);
        stack.firstChild.classList.add('toast-refresh');
      }
    } catch { /* offline for a moment, try again next time */ }
  }

  poll();
  setInterval(poll, POLL_MS);
})();
