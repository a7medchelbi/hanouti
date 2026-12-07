/* =============================================================
   shop.js: shop.html?id=…
   Shop profile (cover, logo, bio, contact) + its products.
   ============================================================= */

import { getShopById, getProductsByShop, getCategories } from '../api.js';
import {
  initLayout, shopLogo, ratingStars, deliveryBadge, productCard, productSkeletons, emptyState, sharePage,
} from '../components.js';
import { getParam, escapeHtml, formatPrice, whatsappLink } from '../utils.js';
import { CONFIG } from '../config.js';

const PRODUCT_COL = 'col-6 col-md-4 col-lg-3';
const PLACEHOLDER_IMG = 'assets/images/placeholder.svg';

const root = document.getElementById('shop-root');
const productsSection = document.getElementById('products-section');
const productsBox = document.getElementById('products');
const sortSelect = document.getElementById('sort-select');

let products = []; // this shop's products, kept for re-sorting

initLayout();
loadPage();

async function loadPage() {
  const shopId = getParam('id');

  try {
    const [shop, categories] = await Promise.all([getShopById(shopId), getCategories()]);

    if (!shop) {
      showNotFound();
      return;
    }

    const category = categories.find((c) => c.id === shop.category);
    document.title = `${shop.name} | ${CONFIG.APP_NAME}`;
    renderProfile(shop, category);

    productsSection.hidden = false;
    productsBox.innerHTML = productSkeletons(4, PRODUCT_COL);
    products = await getProductsByShop(shop.id);
    renderProducts();
  } catch (error) {
    console.error(error);
    root.innerHTML = emptyState({
      icon: 'bi-wifi-off',
      title: "La boutique ne s'est pas chargée",
      text: 'Vérifiez votre connexion puis rechargez la page.',
    });
  } finally {
    root.removeAttribute('aria-busy');
  }
}

function renderProfile(shop, category) {
  const since = new Date(shop.createdAt).toLocaleDateString(CONFIG.LOCALE, { month: 'long', year: 'numeric' });
  const delivery = shop.delivery.available
    ? `Livraison à ${formatPrice(shop.delivery.fee)}${shop.delivery.zones ? `. Zone : ${escapeHtml(shop.delivery.zones)}` : ''}`
    : 'Retrait sur place uniquement';
  const contactMessage = `Bonjour ${shop.name}, je vous contacte depuis ${CONFIG.APP_NAME}.`;

  root.innerHTML = `
    <div class="shop-cover">
      <img src="${escapeHtml(shop.cover || PLACEHOLDER_IMG)}" alt=""
           onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
    </div>

    <div class="shop-profile">
      ${shopLogo(shop, 96)}

      <div class="shop-profile__info">
        <h1>${escapeHtml(shop.name)}</h1>
        <div class="shop-profile__meta mb-3">
          ${category ? `<span><i class="bi ${category.icon}" aria-hidden="true"></i> ${escapeHtml(category.name)}</span>` : ''}
          <span><i class="bi bi-geo-alt" aria-hidden="true"></i> ${escapeHtml(shop.city)}</span>
          ${ratingStars(shop.rating, shop.reviewsCount)}
          <span>Sur ${escapeHtml(CONFIG.APP_NAME)} depuis ${since}</span>
        </div>
        ${shop.bio ? `<p class="shop-profile__bio mb-3">${escapeHtml(shop.bio)}</p>` : ''}
        <div class="d-flex flex-wrap align-items-center gap-2">
          ${deliveryBadge(shop.delivery)}
          <span class="small text-muted">${delivery}</span>
        </div>
      </div>

      <div class="shop-profile__actions">
        <a class="btn btn-whatsapp" href="${whatsappLink(shop.whatsapp, contactMessage)}" target="_blank" rel="noopener">
          <i class="bi bi-whatsapp" aria-hidden="true"></i> Contacter
        </a>
        ${socialLinks(shop)}
        <button class="btn btn-ghost btn-icon" type="button" data-action="share" aria-label="Partager la boutique">
          <i class="bi bi-share" aria-hidden="true"></i>
        </button>
      </div>
    </div>`;

  root.querySelector('[data-action="share"]').addEventListener('click', () => sharePage(shop.name));
}

/** Instagram / Facebook / TikTok icons, only for the accounts the shop filled in */
function socialLinks(shop) {
  const networks = [
    { key: 'instagram', label: 'Instagram', icon: 'bi-instagram', url: (h) => `https://www.instagram.com/${h}` },
    { key: 'facebook', label: 'Facebook', icon: 'bi-facebook', url: (h) => `https://www.facebook.com/${h}` },
    { key: 'tiktok', label: 'TikTok', icon: 'bi-tiktok', url: (h) => `https://www.tiktok.com/@${h}` },
  ];
  return networks
    .filter((n) => shop[n.key])
    .map((n) => `
      <a class="social-link" href="${escapeHtml(n.url(encodeURIComponent(shop[n.key])))}" target="_blank" rel="noopener"
         aria-label="${n.label} de ${escapeHtml(shop.name)}">
        <i class="bi ${n.icon}" aria-hidden="true"></i>
      </a>`)
    .join('');
}

function renderProducts() {
  document.getElementById('products-title').textContent = `Produits (${products.length})`;

  if (products.length === 0) {
    productsBox.innerHTML = `<div class="col-12">${emptyState({
      icon: 'bi-box-seam',
      title: "Cette boutique n'a pas encore de produits",
      text: 'Revenez bientôt, ou contactez-la sur WhatsApp.',
    })}</div>`;
    return;
  }

  // Sort a copy, depending on the select
  const sorted = [...products];
  if (sortSelect.value === 'price-asc') sorted.sort((a, b) => a.price - b.price);
  if (sortSelect.value === 'price-desc') sorted.sort((a, b) => b.price - a.price);
  if (sortSelect.value === 'newest') sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  productsBox.innerHTML = sorted.map((p) => `<div class="${PRODUCT_COL}">${productCard(p)}</div>`).join('');
}

sortSelect.addEventListener('change', renderProducts);

function showNotFound() {
  document.title = `Boutique introuvable | ${CONFIG.APP_NAME}`;
  root.innerHTML = emptyState({
    icon: 'bi-shop',
    title: 'Boutique introuvable',
    text: "Ce lien ne correspond à aucune boutique. Elle a peut-être changé d'adresse.",
    actionText: 'Voir toutes les boutiques',
    actionHref: 'shops.html',
  });
}
