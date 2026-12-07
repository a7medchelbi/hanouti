/* =============================================================
   utils.js: small helper functions used by every page.
   They don't touch data (that's api.js) or build UI (components.js).
   ============================================================= */

import { CONFIG } from './config.js';

/** Read a value from the URL, e.g. getParam('id') on shop.html?id=s1 → "s1" */
export function getParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

/**
 * Make text safe to put inside HTML.
 * ALWAYS use it for data typed by users (shop names, descriptions…),
 * otherwise someone could inject <script> tags into the page (XSS).
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const priceFormatter = new Intl.NumberFormat(CONFIG.LOCALE, {
  style: 'currency',
  currency: CONFIG.CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 3, // the dinar has 1000 millimes
});

/** 45 → "45 DT", 12.5 → "12,5 DT" */
export function formatPrice(amount) {
  return priceFormatter.format(Number(amount) || 0);
}

/** "2026-12-01T10:00:00Z" → "1 déc. 2026" */
export function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString(CONFIG.LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Lowercase and remove accents so "Épicé" matches a search for "epice" */
export function normalizeText(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** Wait until the user stops typing before running fn (used for live search) */
export function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/** Unique-enough id for fake data, e.g. generateId('o') → "o-lq2x9k-4f1a" */
export function generateId(prefix) {
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${time}-${random}`;
}

/** "Dar Lella" → "DL" (used when a shop has no logo) */
export function initials(name) {
  return String(name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

/** "-15 %" badge text from a price and its old price */
export function discountPercent(price, oldPrice) {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round((1 - price / oldPrice) * 100);
}

/**
 * Text of a WhatsApp order message (used by the product page and the cart).
 * @param {Object} order { shopName, items: [{ name, size, color, qty, price }], deliveryFee, customer, note, link }
 */
export function orderMessage({ shopName, items, deliveryFee = 0, customer = null, note = '', link = '', reference = '' }) {
  const lines = [`Bonjour ${shopName},`, `je souhaite commander via ${CONFIG.APP_NAME} :`, ''];
  if (reference) lines.splice(2, 0, `Commande ${reference}`);

  let subtotal = 0;
  for (const item of items) {
    const options = [item.size && `taille ${item.size}`, item.color].filter(Boolean).join(', ');
    const lineTotal = item.price * item.qty;
    subtotal += lineTotal;
    lines.push(`- ${item.qty} x ${item.name}${options ? ` (${options})` : ''} : ${formatPrice(lineTotal)}`);
  }

  lines.push('', `Sous-total : ${formatPrice(subtotal)}`);
  if (deliveryFee) {
    lines.push(`Livraison : ${formatPrice(deliveryFee)}`);
    lines.push(`Total : ${formatPrice(subtotal + deliveryFee)}`);
  }
  if (customer) {
    const address = [customer.address, customer.city].filter(Boolean).join(', ');
    lines.push('', `Nom : ${customer.name}`, `Téléphone : ${formatPhone(customer.phone)}`);
    if (address) lines.push(`Adresse : ${address}`);
  }
  if (note) lines.push(`Remarque : ${note}`);
  if (link) lines.push('', link);

  return lines.join('\n');
}

/** Short order number shown to people: "o-mbx2k3-4f1a" → "#K34F1A" */
export function orderRef(orderId) {
  return `#${String(orderId).replace(/^o-/, '').replace(/-/g, '').slice(-6).toUpperCase()}`;
}

/**
 * Clean a Tunisian phone number typed by a user.
 * "22 123 456", "+216 22123456", "0021622123456" → "21622123456"
 * Returns null if it isn't 8 digits after removing the country code.
 */
export function normalizePhone(input) {
  let digits = String(input ?? '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith(CONFIG.COUNTRY_CODE) && digits.length === 11) digits = digits.slice(3);
  return /^\d{8}$/.test(digits) ? CONFIG.COUNTRY_CODE + digits : null;
}

/** "21622123456" → "22 123 456" (readable local format) */
export function formatPhone(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '');
  const local = digits.startsWith(CONFIG.COUNTRY_CODE) ? digits.slice(CONFIG.COUNTRY_CODE.length) : digits;
  return local.length === 8 ? `${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}` : String(phone ?? '');
}

/** Simple e-mail check (the real check is the confirmation e-mail of a real backend) */
export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email ?? '').trim());
}

/**
 * Social handle from whatever the seller pastes:
 * "@darlella", "https://www.instagram.com/darlella/" → "darlella"
 */
export function cleanHandle(value) {
  return String(value ?? '')
    .trim()
    .replace(/^https?:\/\/(www\.)?[a-z]+\.com\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');
}

/**
 * Page to open after login, from ?next=…
 * Only our own pages are allowed ("open redirect" protection:
 * a link like login.html?next=https://evil.com must not send users away).
 */
export function safeNextPage(fallback) {
  const next = getParam('next');
  return next && /^[a-z-]+\.html(\?[\w=&%.-]*)?$/.test(next) ? next : fallback;
}

/**
 * Shrink a photo chosen by the user and return it as text (data URL),
 * so it fits in localStorage. A real backend would upload the file instead.
 */
export function resizeImage(file, maxSize = 900, quality = 0.75) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error(`« ${file.name} » n'est pas une image.`));
      return;
    }
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Impossible de lire « ${file.name} ».`));
    };
    img.src = url;
  });
}

/**
 * Build a link that opens WhatsApp with a pre-filled message.
 * phone: international format without "+" (e.g. "21612345678")
 */
export function whatsappLink(phone, message = '') {
  const number = (CONFIG.TEST_WHATSAPP_NUMBER || phone || '').replace(/\D/g, '');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
