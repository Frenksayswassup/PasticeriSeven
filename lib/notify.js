// Notifications: tells the customer about their order status, the way they chose at checkout,
// and tells the shop about every new order (Telegram and/or email).
//
//   Email     -> sent automatically. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM (e.g. Gmail app password)
//   WhatsApp  -> logged as "manual": the admin order page shows a one-click button that opens WhatsApp
//                with the message already written, sent from the shop's own phone (free, no API needed)
//   Shop      -> TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID, and/or ADMIN_NOTIFY_EMAIL
// A channel that isn't configured is logged as "skipped" so the admin can see it and use WhatsApp instead.
// Sending never blocks or breaks an order: errors are caught and saved in the notifications table.
const nodemailer = require('nodemailer');
const db = require('../db');
const { STATUS, lek, fmtDate } = require('./helpers');

const env = (k) => (process.env[k] || '').trim();
const shopName = () => env('SHOP_NAME') || 'Pasticeri Seven';
// RENDER_EXTERNAL_URL is set automatically on Render (https://…onrender.com)
const baseUrl = () => (env('BASE_URL') || env('RENDER_EXTERNAL_URL') || `http://localhost:${env('PORT') || 3000}`).replace(/\/$/, '');
const trackUrl = (order) => `${baseUrl()}/porosia/${encodeURIComponent(order.order_code)}`;

const channels = {
  email: () => Boolean(env('SMTP_HOST') && env('SMTP_FROM')),
  telegram: () => Boolean(env('TELEGRAM_BOT_TOKEN') && env('TELEGRAM_CHAT_ID')),
};

// Albanian numbers are usually typed as 069 123 4567 -> +355691234567
function toE164(phone) {
  const p = String(phone || '').replace(/[^\d+]/g, '');
  if (p.startsWith('+')) return p;
  if (p.startsWith('00')) return `+${p.slice(2)}`;
  if (p.startsWith('0')) return `+355${p.slice(1)}`;
  return `+${p}`;
}

// ---------- Message texts ----------
function customerMessage(order, event) {
  const code = order.order_code;
  const when = `${fmtDate(order.wanted_date)}${order.wanted_time ? ` ora ${order.wanted_time}` : ''}`;
  const pickup = order.fulfillment !== 'delivery';
  const texts = {
    new: `Porosia juaj ${code} u pranua (${lek(order.total)}). Do t'ju njoftojmë sapo të konfirmohet.`,
    confirmed: `Porosia juaj ${code} u konfirmua! Do të jetë gati më ${when}.`,
    in_progress: `Porosia juaj ${code} po përgatitet tani.`,
    ready: pickup
      ? `Porosia juaj ${code} është gati! Mund ta merrni në ${env('SHOP_ADDRESS') || 'pastiçeri'}.`
      : `Porosia juaj ${code} është gati dhe niset së shpejti drejt jush.`,
    completed: `Porosia ${code} përfundoi. Faleminderit që zgjodhët ${shopName()}!`,
    cancelled: `Porosia juaj ${code} u anulua.${env('SHOP_PHONE') ? ` Për pyetje: ${env('SHOP_PHONE')}.` : ''}`,
  };
  return `${shopName()}: ${texts[event]} Statusi: ${trackUrl(order)}`;
}

function adminMessage(order, items) {
  const lines = items.map((it) => `• ${it.quantity} × ${it.name}`).join('\n');
  return [
    `🛎️ Porosi e re ${order.order_code}`,
    `${order.customer_name} · ${order.phone}${order.email ? ` · ${order.email}` : ''}`,
    `${order.fulfillment === 'delivery' ? `🚗 Dërgesë: ${order.address}` : '🏪 E merr vetë'}`,
    `📅 ${fmtDate(order.wanted_date)}${order.wanted_time ? ` ${order.wanted_time}` : ''}`,
    lines,
    `Totali: ${lek(order.total)}`,
    order.notes ? `📝 ${order.notes}` : '',
    `${baseUrl()}/admin/porosite/${order.id}`,
  ].filter(Boolean).join('\n');
}

// ---------- Senders ----------
let transporter;
function mailer() {
  if (!transporter) {
    const port = Number(env('SMTP_PORT') || 587);
    transporter = nodemailer.createTransport({
      host: env('SMTP_HOST'), port, secure: port === 465,
      auth: env('SMTP_USER') ? { user: env('SMTP_USER'), pass: env('SMTP_PASS') } : undefined,
    });
  }
  return transporter;
}

const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function sendEmail(to, subject, text) {
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#3b2418">${
    escHtml(text).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, '<br>')}</div>`;
  await mailer().sendMail({ from: env('SMTP_FROM'), to, subject, text, html });
}

async function sendTelegram(text) {
  const res = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env('TELEGRAM_CHAT_ID'), text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(`Telegram ${res.status}: ${data.description || res.statusText}`);
  }
}

// wa.me link that opens WhatsApp with the message ready to send (number in international format, digits only)
const whatsappLink = (order, text) => `https://wa.me/${toE164(order.phone).slice(1)}?text=${encodeURIComponent(text)}`;

// Runs one send and records the outcome
async function deliver({ order, audience, channel, recipient, event, message, send }) {
  let status = 'sent', error = null;
  if (!recipient) { status = 'skipped'; error = 'Mungon kontakti'; }
  else if (channel === 'whatsapp') { status = 'manual'; } // the admin sends it with the button on the order page
  else if (!channels[channel]()) { status = 'skipped'; error = `${channel.toUpperCase()} nuk është konfiguruar në .env`; }
  else {
    try { await send(); } catch (err) { status = 'failed'; error = String(err.message || err).slice(0, 500); }
  }
  if (status === 'skipped' || status === 'failed') console.warn(`[notify] ${audience}/${channel} ${order.order_code} ${status}: ${error}`);
  await db.query(
    `INSERT INTO notifications (order_id, audience, channel, recipient, event, message, status, error)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [order.id, audience, channel, recipient || null, event, message, status, error]
  ).catch((err) => console.error('[notify] could not log notification', err.message));
  return status;
}

// ---------- Public API ----------
async function notifyCustomer(order, event) {
  if (!STATUS[event]) return;
  const message = customerMessage(order, event);
  const viaEmail = order.notify_via === 'email' && order.email;
  if (viaEmail) {
    const subject = `${shopName()} · Porosia ${order.order_code}: ${STATUS[event].label}`;
    return deliver({ order, audience: 'customer', channel: 'email', recipient: order.email, event, message,
      send: () => sendEmail(order.email, subject, message) });
  }
  return deliver({ order, audience: 'customer', channel: 'whatsapp', recipient: toE164(order.phone), event, message });
}

// The customer's chosen channel ('email' only counts when they gave an email; everything else is WhatsApp)
const channelFor = (order) => (order.notify_via === 'email' && order.email ? 'email' : 'whatsapp');

async function notifyAdminNewOrder(order, items) {
  const message = adminMessage(order, items);
  const jobs = [];
  if (channels.telegram() || !env('ADMIN_NOTIFY_EMAIL')) {
    jobs.push(deliver({ order, audience: 'admin', channel: 'telegram', recipient: env('TELEGRAM_CHAT_ID') || 'shop',
      event: 'new', message, send: () => sendTelegram(message) }));
  }
  if (env('ADMIN_NOTIFY_EMAIL')) {
    jobs.push(deliver({ order, audience: 'admin', channel: 'email', recipient: env('ADMIN_NOTIFY_EMAIL'), event: 'new', message,
      send: () => sendEmail(env('ADMIN_NOTIFY_EMAIL'), `🛎️ Porosi e re ${order.order_code} · ${lek(order.total)}`, message) }));
  }
  await Promise.all(jobs);
}

// Fire-and-forget wrappers: callers never wait for (or crash on) a slow SMS/email provider
const background = (fn) => (...args) => { fn(...args).catch((err) => console.error('[notify]', err)); };

module.exports = {
  notifyCustomer: background(notifyCustomer),
  notifyCustomerNow: (...args) => notifyCustomer(...args).catch((err) => console.error('[notify]', err)),
  notifyAdminNewOrder: background(notifyAdminNewOrder),
  customerMessage, whatsappLink, channelFor, toE164, channels,
};
