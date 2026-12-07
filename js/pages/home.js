/* =============================================================
   home.js: index.html
   Hero mosaic, shop bubbles, categories, featured shops,
   new products.
   ============================================================= */

import { getCategories, getShops, getFeaturedShops, getNewProducts } from '../api.js';
import {
  initLayout, shopBubble, categoryTile, shopCard, productCard,
  productSkeletons, shopSkeletons, emptyState,
} from '../components.js';
import { escapeHtml, formatPrice } from '../utils.js';

// Page elements
const mosaicBox = document.getElementById('hero-mosaic');
const bubblesBox = document.getElementById('shop-bubbles');
const categoriesBox = document.getElementById('categories');
const featuredBox = document.getElementById('featured-shops');
const productsBox = document.getElementById('new-products');

const PRODUCT_COL = 'col-6 col-md-4 col-lg-3';
const SHOP_COL = 'col-12 col-sm-6 col-lg-3';

initLayout();
loadPage();

async function loadPage() {
  // 1. Show loading placeholders
  featuredBox.innerHTML = shopSkeletons(4, SHOP_COL);
  productsBox.innerHTML = productSkeletons(8, PRODUCT_COL);

  try {
    // 2. Load all data in parallel
    const [categories, shops, featured, newProducts] = await Promise.all([
      getCategories(),
      getShops({ sort: 'newest' }),
      getFeaturedShops(4),
      getNewProducts(8),
    ]);

    // Lookup tables: id → object
    const categoryById = Object.fromEntries(categories.map((c) => [c.id, c]));
    const shopById = Object.fromEntries(shops.map((s) => [s.id, s]));

    // 3. Render each section
    renderMosaic(newProducts.slice(0, 3), shopById);
    bubblesBox.innerHTML = shops.map(shopBubble).join('');
    categoriesBox.innerHTML = categories.map((c) => `<div class="col">${categoryTile(c)}</div>`).join('');
    featuredBox.innerHTML = featured
      .map((shop) => `<div class="${SHOP_COL}">${shopCard(shop, categoryById[shop.category])}</div>`)
      .join('');
    productsBox.innerHTML = newProducts
      .map((p) => `<div class="${PRODUCT_COL}">${productCard(p, shopById[p.shopId])}</div>`)
      .join('');
  } catch (error) {
    console.error(error);
    mosaicBox.innerHTML = '';
    featuredBox.innerHTML = '';
    productsBox.innerHTML = emptyState({
      icon: 'bi-wifi-off',
      title: 'Les boutiques ne se sont pas chargées',
      text: 'Vérifiez votre connexion puis rechargez la page.',
      actionText: 'Recharger',
      actionHref: 'index.html',
    });
  }
}

/** 3 newest products as big photos with a shop + price label */
function renderMosaic(products, shopById) {
  mosaicBox.innerHTML = products.map((p) => `
    <a class="mosaic-item" href="product.html?id=${encodeURIComponent(p.id)}">
      <img src="${escapeHtml(p.images[0])}" alt="${escapeHtml(p.name)}">
      <span class="mosaic-item__tag">
        <strong>${formatPrice(p.price)}</strong>
        ${escapeHtml(shopById[p.shopId]?.name || '')}
      </span>
    </a>`).join('');
}
