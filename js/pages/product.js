/* =============================================================
   product.js: product.html?id=…
   Gallery, variants (size/color), quantity, add to cart,
   order directly on WhatsApp, other products from the shop.
   ============================================================= */

import { getProductById, getShopById, getProductsByShop, addToCart } from '../api.js';
import { initLayout, shopLogo, productCard, emptyState, showToast, sharePage } from '../components.js';
import {
  getParam, escapeHtml, formatPrice, discountPercent, orderMessage, whatsappLink,
} from '../utils.js';
import { CONFIG } from '../config.js';

const PLACEHOLDER_IMG = 'assets/images/placeholder.svg';
const IMG_FALLBACK = `onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'"`;

const root = document.getElementById('product-root');

let product = null;
let shop = null;

initLayout();
loadPage();

async function loadPage() {
  try {
    product = await getProductById(getParam('id'));
    if (!product) {
      showNotFound();
      return;
    }
    shop = await getShopById(product.shopId);

    document.title = `${product.name} | ${CONFIG.APP_NAME}`;
    renderProduct();
    setupGallery();
    setupBuyForm();
    loadRelated().catch(console.error); // optional section: an error here shouldn't break the page
  } catch (error) {
    console.error(error);
    root.innerHTML = emptyState({
      icon: 'bi-wifi-off',
      title: "Le produit ne s'est pas chargé",
      text: 'Vérifiez votre connexion puis rechargez la page.',
    });
  } finally {
    root.removeAttribute('aria-busy');
  }
}


/* ---------- Render ---------- */
function renderProduct() {
  const images = product.images.length ? product.images : [PLACEHOLDER_IMG];
  const discount = discountPercent(product.price, product.oldPrice);
  const outOfStock = product.stock <= 0;

  root.innerHTML = `
    <div class="product-page">
      <nav aria-label="Fil d'Ariane">
        <ol class="breadcrumb">
          <li class="breadcrumb-item"><a href="index.html">Accueil</a></li>
          <li class="breadcrumb-item"><a href="shop.html?id=${encodeURIComponent(shop.id)}">${escapeHtml(shop.name)}</a></li>
          <li class="breadcrumb-item active" aria-current="page">${escapeHtml(product.name)}</li>
        </ol>
      </nav>

      <div class="row g-4 g-lg-5">
        <!-- Gallery -->
        <div class="col-lg-7">
          <div class="gallery">
            <div class="gallery__main">
              <img id="main-image" src="${escapeHtml(images[0])}" alt="${escapeHtml(product.name)}, photo 1" ${IMG_FALLBACK}>
            </div>
            ${images.length > 1 ? `
              <div class="gallery__thumbs">
                ${images.map((src, i) => `
                  <button class="gallery__thumb" type="button" data-index="${i}" aria-current="${i === 0}"
                          aria-label="Voir la photo ${i + 1}">
                    <img src="${escapeHtml(src)}" alt="" loading="lazy" ${IMG_FALLBACK}>
                  </button>`).join('')}
              </div>` : ''}
          </div>
        </div>

        <!-- Info + buy -->
        <div class="col-lg-5">
          <a class="product-shop-link" href="shop.html?id=${encodeURIComponent(shop.id)}">
            ${shopLogo(shop, 32)} ${escapeHtml(shop.name)}
          </a>
          <h1 class="product-title">${escapeHtml(product.name)}</h1>

          <div class="product-price">
            <span class="price">${formatPrice(product.price)}</span>
            ${product.oldPrice ? `<s class="price-old ms-0"><span class="visually-hidden">Ancien prix :</span>${formatPrice(product.oldPrice)}</s>` : ''}
            ${discount ? `<span class="badge-soft is-warning">-${discount} %</span>` : ''}
          </div>
          ${stockNote()}

          <form id="buy-form" novalidate>
            ${variantGroup('size', 'Taille', product.variants.sizes)}
            ${variantGroup('color', 'Couleur', product.variants.colors)}

            <div class="mb-2">
              <label class="form-label d-block" for="qty-input">Quantité</label>
              <div class="qty-stepper">
                <button type="button" data-qty="-1" aria-label="Diminuer la quantité">−</button>
                <input id="qty-input" type="number" inputmode="numeric" min="1" max="${Math.max(product.stock, 1)}" value="1">
                <button type="button" data-qty="1" aria-label="Augmenter la quantité">+</button>
              </div>
            </div>

            <div class="buy-actions">
              <button class="btn btn-primary btn-lg" type="submit" ${outOfStock ? 'disabled' : ''}>
                <i class="bi bi-bag-plus" aria-hidden="true"></i> Ajouter au panier
              </button>
              <button class="btn btn-whatsapp btn-lg" type="button" data-action="whatsapp" ${outOfStock ? 'disabled' : ''}>
                <i class="bi bi-whatsapp" aria-hidden="true"></i> Commander sur WhatsApp
              </button>
              <button class="btn btn-ghost" type="button" data-action="share">
                <i class="bi bi-share" aria-hidden="true"></i> Partager
              </button>
            </div>
          </form>

          <div class="info-box mb-4">
            <i class="bi ${shop.delivery.available ? 'bi-truck' : 'bi-shop'}" aria-hidden="true"></i>
            <div>
              ${shop.delivery.available
                ? `<p class="fw-semibold">Livraison ${formatPrice(shop.delivery.fee)}</p>
                   <p class="text-muted">${escapeHtml(shop.delivery.zones || '')}. ${escapeHtml(shop.name)} livre ses commandes séparément.</p>`
                : `<p class="fw-semibold">Retrait sur place à ${escapeHtml(shop.city)}</p>
                   <p class="text-muted">Cette boutique ne livre pas pour l'instant. Elle vous donnera l'adresse sur WhatsApp.</p>`}
            </div>
          </div>

          ${product.description ? `
            <div class="product-description">
              <h2>Description</h2>
              <p>${escapeHtml(product.description)}</p>
            </div>` : ''}
        </div>
      </div>
    </div>`;
}

function stockNote() {
  if (product.stock <= 0) return '<p class="stock-note is-out">Épuisé</p>';
  if (product.stock <= 3) return `<p class="stock-note is-low">Plus que ${product.stock} en stock</p>`;
  return '<p class="stock-note is-ok">En stock</p>';
}

/** Radio buttons shown as chips. A single option is pre-selected. */
function variantGroup(name, label, options) {
  if (!options?.length) return '';
  const single = options.length === 1;
  return `
    <fieldset class="variant-group" data-variant="${name}">
      <legend class="form-label">${label}</legend>
      <div class="d-flex flex-wrap gap-2">
        ${options.map((option, i) => `
          <input class="btn-check" type="radio" name="${name}" id="${name}-${i}" value="${escapeHtml(option)}" ${single ? 'checked' : ''}>
          <label class="chip" for="${name}-${i}">${escapeHtml(option)}</label>`).join('')}
      </div>
      <p class="variant-error" id="${name}-error" hidden>Choisissez une ${label.toLowerCase()}.</p>
    </fieldset>`;
}


/* ---------- Interactions ---------- */
function setupGallery() {
  const mainImage = document.getElementById('main-image');
  root.querySelectorAll('.gallery__thumb').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      const index = Number(thumb.dataset.index);
      mainImage.src = product.images[index];
      mainImage.alt = `${product.name}, photo ${index + 1}`;
      root.querySelectorAll('.gallery__thumb').forEach((t) => t.setAttribute('aria-current', t === thumb));
    });
  });
}

function setupBuyForm() {
  const form = document.getElementById('buy-form');
  const qtyInput = document.getElementById('qty-input');
  const maxQty = Math.max(product.stock, 1);

  // − / + buttons
  form.querySelectorAll('[data-qty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      qtyInput.value = clamp(Number(qtyInput.value) + Number(btn.dataset.qty), 1, maxQty);
    });
  });
  qtyInput.addEventListener('change', () => {
    qtyInput.value = clamp(Math.floor(Number(qtyInput.value) || 1), 1, maxQty);
  });

  // Hide the error message as soon as an option is picked
  form.addEventListener('change', (e) => {
    if (e.target.name === 'size' || e.target.name === 'color') {
      document.getElementById(`${e.target.name}-error`).hidden = true;
    }
  });

  // "Ajouter au panier" = form submit
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const choice = readChoice(form);
    if (!choice) return;
    try {
      await addToCart({ productId: product.id, ...choice });
      showAddedFeedback(form.querySelector('button[type="submit"]'));
      showToast(`Ajouté au panier : ${product.name}`);
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  // "Commander sur WhatsApp": opens a chat with the shop, message already written
  form.querySelector('[data-action="whatsapp"]').addEventListener('click', () => {
    const choice = readChoice(form);
    if (!choice) return;
    const message = orderMessage({
      shopName: shop.name,
      items: [{ name: product.name, price: product.price, ...choice }],
      link: window.location.href,
    });
    window.open(whatsappLink(shop.whatsapp, message), '_blank', 'noopener');
  });

  form.querySelector('[data-action="share"]').addEventListener('click', () => sharePage(product.name));
}

/** The button says "Ajouté" with a check for a moment, then goes back to normal */
let addedTimer;
function showAddedFeedback(button) {
  clearTimeout(addedTimer);
  button.classList.add('is-added');
  button.innerHTML = '<i class="bi bi-check2" aria-hidden="true"></i> Ajouté';
  addedTimer = setTimeout(() => {
    button.classList.remove('is-added');
    button.innerHTML = '<i class="bi bi-bag-plus" aria-hidden="true"></i> Ajouter au panier';
  }, 1800);
}

/**
 * Read size, color and quantity from the form.
 * Returns null (and shows an error) if a required option is missing.
 */
function readChoice(form) {
  const size = form.elements.size ? form.querySelector('input[name="size"]:checked')?.value : null;
  const color = form.elements.color ? form.querySelector('input[name="color"]:checked')?.value : null;

  let firstMissing = null;
  for (const [name, value] of [['size', size], ['color', color]]) {
    if (form.elements[name] && !value) {
      document.getElementById(`${name}-error`).hidden = false;
      firstMissing ??= form.querySelector(`input[name="${name}"]`);
    }
  }
  if (firstMissing) {
    firstMissing.focus(); // bring keyboard / screen reader users to the problem
    return null;
  }

  return { size: size || null, color: color || null, qty: Number(document.getElementById('qty-input').value) };
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}


/* ---------- Other products from this shop ---------- */
async function loadRelated() {
  const others = (await getProductsByShop(shop.id)).filter((p) => p.id !== product.id).slice(0, 4);
  if (others.length === 0) return;

  document.getElementById('related-link').href = `shop.html?id=${encodeURIComponent(shop.id)}`;
  document.getElementById('related').innerHTML = others
    .map((p) => `<div class="col-6 col-md-4 col-lg-3">${productCard(p)}</div>`)
    .join('');
  document.getElementById('related-section').hidden = false;
}

function showNotFound() {
  document.title = `Produit introuvable | ${CONFIG.APP_NAME}`;
  root.innerHTML = emptyState({
    icon: 'bi-box-seam',
    title: 'Produit introuvable',
    text: "Ce produit n'existe plus ou le lien est incorrect.",
    actionText: 'Voir tous les produits',
    actionHref: 'shops.html?view=products',
  });
}
