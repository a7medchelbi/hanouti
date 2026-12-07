/* =============================================================
   styleguide.js: styleguide.html (dev page)
   Renders the real components with real data from api.js,
   so this page also checks that the data layer works.
   ============================================================= */

import {
  getCategories, getShops, getFeaturedShops, getNewProducts, getCities, getProducts, resetData,
} from '../api.js';
import {
  initLayout, productCard, shopCard, categoryTile, ratingStars, emptyState,
  productSkeletons, showToast, getCategoryMap,
} from '../components.js';
import { escapeHtml } from '../utils.js';

// Color tokens to display (names from variables.css)
const COLOR_TOKENS = [
  'primary', 'primary-hover', 'primary-soft', 'accent', 'accent-soft', 'whatsapp',
  'bg', 'surface', 'surface-alt', 'border', 'text', 'text-muted',
  'success', 'danger', 'warning',
];

function renderSwatches() {
  const styles = getComputedStyle(document.documentElement);
  document.getElementById('swatches').innerHTML = COLOR_TOKENS.map((name) => {
    const value = styles.getPropertyValue(`--color-${name}`).trim();
    return `
      <div class="sg-swatch">
        <div class="sg-swatch__color" style="background: var(--color-${name})"></div>
        <div class="sg-swatch__label"><code>--color-${name}</code>${value}</div>
      </div>`;
  }).join('');
}

async function renderData() {
  const productsBox = document.getElementById('products');
  productsBox.innerHTML = productSkeletons(4); // loading state first

  // Load everything in parallel
  const [categories, categoryMap, featured, newProducts, cities, allShops, allProducts] = await Promise.all([
    getCategories(), getCategoryMap(), getFeaturedShops(3), getNewProducts(4), getCities(), getShops(), getProducts(),
  ]);

  document.getElementById('api-summary').textContent =
    `api.js : ${allShops.length} boutiques, ${allProducts.length} produits, ${categories.length} catégories, ${cities.length} villes.`;

  // Category chips: tap to toggle (aria-pressed tells screen readers the state)
  const chips = document.getElementById('chips');
  chips.innerHTML = categories.map((c, i) =>
    `<button class="chip" type="button" aria-pressed="${i === 0}"><i class="bi ${c.icon}" aria-hidden="true"></i>${escapeHtml(c.name)}</button>`).join('');
  chips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) chip.setAttribute('aria-pressed', chip.getAttribute('aria-pressed') !== 'true');
  });

  document.getElementById('rating-demo').innerHTML = ratingStars(4.8, 126);

  document.getElementById('sg-city').insertAdjacentHTML('beforeend',
    cities.map((city) => `<option>${escapeHtml(city)}</option>`).join(''));

  document.getElementById('categories').innerHTML =
    categories.map((c) => `<div class="col">${categoryTile(c)}</div>`).join('');

  document.getElementById('shops').innerHTML = featured
    .map((shop) => `<div class="col-12 col-sm-6 col-lg-4">${shopCard(shop, categoryMap[shop.category])}</div>`)
    .join('');

  const shopsById = Object.fromEntries(allShops.map((s) => [s.id, s]));
  productsBox.innerHTML = newProducts
    .map((p) => `<div class="col-6 col-md-4 col-lg-3">${productCard(p, shopsById[p.shopId])}</div>`)
    .join('');
}

function renderStates() {
  document.getElementById('empty-demo').innerHTML = emptyState({
    icon: 'bi-bag',
    title: 'Votre panier est vide',
    text: 'Parcourez les boutiques et ajoutez des produits pour passer commande.',
    actionText: 'Voir les boutiques',
    actionHref: 'shops.html',
  });
  document.getElementById('skeleton-demo').innerHTML = productSkeletons(2, 'col-6');

  const messages = {
    success: 'Ajouté au panier',
    error: "Le produit n'a pas pu être ajouté. Réessayez.",
    info: 'Chaque boutique livre séparément.',
  };
  document.querySelectorAll('[data-toast]').forEach((btn) => {
    btn.addEventListener('click', () => showToast(messages[btn.dataset.toast], btn.dataset.toast));
  });

  document.getElementById('reset-data').addEventListener('click', async () => {
    await resetData();
    showToast('Données de démo réinitialisées');
    setTimeout(() => location.reload(), 800);
  });
}

initLayout();
renderSwatches();
renderStates();
renderData().catch((error) => {
  console.error(error);
  document.getElementById('products').innerHTML = emptyState({
    icon: 'bi-wifi-off',
    title: 'Données introuvables',
    text: 'Ouvrez le site avec Live Server (clic droit sur index.html, "Open with Live Server").',
  });
});
