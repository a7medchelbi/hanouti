/* =============================================================
   components.js: reusable pieces of UI.
   -------------------------------------------------------------
   Each function returns an HTML string (or inserts it in the page).
   Data typed by users always goes through escapeHtml().
   ============================================================= */

import { CONFIG } from './config.js';
import { escapeHtml, formatPrice, initials, discountPercent } from './utils.js';
import { getCategories, getCartCount, getCurrentUser, logout } from './api.js';

const PLACEHOLDER_IMG = 'assets/images/placeholder.svg';

/* If an online image fails (no internet), show the local placeholder instead */
const IMG_FALLBACK = `onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'"`;


/* =============================================================
   Layout: navbar + footer, injected on every page
   -------------------------------------------------------------
   Each page has <div id="site-header"></div> and
   <div id="site-footer"></div>, and <body data-page="…">
   so the navbar knows which link is active.
   ============================================================= */

/** Call this once at the top of every page script */
export async function initLayout() {
  const page = document.body.dataset.page || '';
  const user = await getCurrentUser();

  document.getElementById('site-header').outerHTML = navbarHTML(page, user);
  document.getElementById('site-footer').outerHTML = footerHTML();

  // Cart badge: set now, then update whenever the cart changes
  updateCartBadge(await getCartCount());
  window.addEventListener('cart:updated', (e) => updateCartBadge(e.detail.count, true));

  // Logout button (only exists when logged in)
  document.querySelector('[data-action="logout"]')?.addEventListener('click', async () => {
    await logout();
    window.location.href = 'index.html';
  });

  return user; // pages can reuse it (e.g. the dashboard checks the role)
}

function navbarHTML(page, user) {
  // aria-current="page" marks the active link for screen readers and CSS
  const current = (name) => (page === name ? 'aria-current="page"' : '');
  const searchValue = escapeHtml(new URLSearchParams(location.search).get('q') || '');

  let accountLinks = `
    <li class="nav-item"><a class="nav-link" href="login.html" ${current('login')}>Se connecter</a></li>
    <li class="nav-item ms-lg-2">
      <a class="btn btn-outline-primary btn-sm my-2 my-lg-0" href="register.html?role=seller">Ouvrir ma boutique</a>
    </li>`;

  if (user) {
    const spaceLink = user.role === 'seller'
      ? `<li class="nav-item"><a class="nav-link" href="dashboard.html" ${current('dashboard')}>Ma boutique</a></li>`
      : '';
    accountLinks = `
      ${spaceLink}
      <li class="nav-item">
        <button class="nav-link btn btn-link text-start" type="button" data-action="logout">
          Se déconnecter <span class="visually-hidden">(${escapeHtml(user.name)})</span>
        </button>
      </li>`;
  }

  return `
  <header class="site-header sticky-top">
    <nav class="navbar navbar-expand-lg" aria-label="Navigation principale">
      <div class="container">
        <a class="navbar-brand" href="index.html">${escapeHtml(CONFIG.APP_NAME)}</a>

        <!-- Cart + menu button: always visible, last on desktop -->
        <div class="navbar-actions order-lg-last">
          <a class="btn btn-ghost btn-icon cart-link" href="cart.html" aria-label="Panier">
            <i class="bi bi-bag" aria-hidden="true"></i>
            <span class="cart-badge" data-cart-count hidden>0</span>
          </a>
          <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#main-nav"
                  aria-controls="main-nav" aria-expanded="false" aria-label="Ouvrir le menu">
            <span class="navbar-toggler-icon"></span>
          </button>
        </div>

        <div class="collapse navbar-collapse order-lg-1" id="main-nav">
          <ul class="navbar-nav ms-lg-auto align-items-lg-center">
            <li class="nav-item"><a class="nav-link" href="index.html" ${current('home')}>Accueil</a></li>
            <li class="nav-item"><a class="nav-link" href="shops.html" ${current('shops')}>Boutiques</a></li>
            ${accountLinks}
          </ul>
        </div>

        <!-- Search: own row on mobile, between logo and links on desktop.
             Hidden on the home page, which has a big search in the hero. -->
        <form class="site-search order-last order-lg-0" role="search" action="shops.html" ${page === 'home' ? 'hidden' : ''}>
          <label class="visually-hidden" for="site-search-input">Rechercher</label>
          <i class="bi bi-search" aria-hidden="true"></i>
          <input class="form-control" id="site-search-input" type="search" name="q"
                 placeholder="Rechercher une boutique, un produit…" value="${searchValue}">
        </form>
      </div>
    </nav>
  </header>`;
}

function footerHTML() {
  const year = new Date().getFullYear();
  return `
  <footer class="site-footer">
    <div class="container">
      <div class="row g-4">
        <div class="col-12 col-md-5">
          <p class="footer-brand mb-2">${escapeHtml(CONFIG.APP_NAME)}</p>
          <p class="text-muted mb-0">${escapeHtml(CONFIG.APP_TAGLINE)}</p>
        </div>
        <div class="col-6 col-md-3 offset-md-1">
          <h2>Acheter</h2>
          <ul>
            <li><a href="shops.html">Toutes les boutiques</a></li>
            <li><a href="cart.html">Mon panier</a></li>
          </ul>
        </div>
        <div class="col-6 col-md-3">
          <h2>Vendre</h2>
          <ul>
            <li><a href="register.html?role=seller">Ouvrir ma boutique</a></li>
            <li><a href="dashboard.html">Espace vendeur</a></li>
          </ul>
        </div>
      </div>
      <p class="footer-bottom mb-0">© ${year} ${escapeHtml(CONFIG.APP_NAME)}. Fait en Tunisie.</p>
    </div>
  </footer>`;
}

function updateCartBadge(count, animate = false) {
  const badge = document.querySelector('[data-cart-count]');
  if (!badge) return;
  const previous = Number(badge.dataset.count || 0);
  badge.dataset.count = count;
  badge.textContent = count > 99 ? '99+' : count;
  badge.hidden = count === 0;
  badge.closest('a').setAttribute('aria-label', `Panier, ${count} article${count > 1 ? 's' : ''}`);

  // Small "bump" when something was added, so the eye goes to the cart
  if (animate && count > previous) {
    badge.classList.remove('is-bumping');
    void badge.offsetWidth; // forces the browser to restart the animation
    badge.classList.add('is-bumping');
  }
}


/* =============================================================
   Cards
   ============================================================= */

/**
 * Product card for grids.
 * @param {Object} product
 * @param {Object} [shop] if given, the shop name is shown above the title
 */
export function productCard(product, shop = null) {
  const image = product.images?.[0] || PLACEHOLDER_IMG;
  const discount = discountPercent(product.price, product.oldPrice);

  return `
  <article class="product-card">
    <a class="product-card__link" href="product.html?id=${encodeURIComponent(product.id)}">
      <div class="product-card__media">
        <img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="lazy" ${IMG_FALLBACK}>
        ${discount ? `<span class="badge-promo">-${discount} %</span>` : ''}
      </div>
      <div class="product-card__body">
        ${shop ? `<p class="product-card__shop">${escapeHtml(shop.name)}</p>` : ''}
        <h3 class="product-card__title">${escapeHtml(product.name)}</h3>
        <p class="mb-0">
          <span class="price">${formatPrice(product.price)}</span>
          ${product.oldPrice ? `<s class="price-old"><span class="visually-hidden">Ancien prix :</span>${formatPrice(product.oldPrice)}</s>` : ''}
        </p>
      </div>
    </a>
  </article>`;
}

/**
 * Shop card for grids.
 * @param {Object} shop
 * @param {Object} [category] the shop's category object (for its name)
 */
export function shopCard(shop, category = null) {
  return `
  <article class="shop-card">
    <a class="shop-card__link" href="shop.html?id=${encodeURIComponent(shop.id)}">
      <div class="shop-card__cover">
        <img src="${escapeHtml(shop.cover || PLACEHOLDER_IMG)}" alt="" loading="lazy" ${IMG_FALLBACK}>
      </div>
      <div class="shop-card__body">
        ${shopLogo(shop)}
        <h3 class="shop-card__name">${escapeHtml(shop.name)}</h3>
        <div class="shop-card__meta">
          ${category ? `<span>${escapeHtml(category.name)}</span>` : ''}
          <span><i class="bi bi-geo-alt" aria-hidden="true"></i> ${escapeHtml(shop.city)}</span>
          ${ratingStars(shop.rating, shop.reviewsCount)}
        </div>
        ${shop.bio ? `<p class="shop-card__bio">${escapeHtml(shop.bio)}</p>` : ''}
        ${deliveryBadge(shop.delivery)}
      </div>
    </a>
  </article>`;
}

/** Round logo; falls back to initials on a colored circle */
export function shopLogo(shop, size = 64) {
  if (shop.logo) {
    return `<img class="shop-logo" src="${escapeHtml(shop.logo)}" alt="Logo ${escapeHtml(shop.name)}"
                 width="${size}" height="${size}" loading="lazy" ${IMG_FALLBACK}>`;
  }
  return `<span class="shop-logo d-inline-flex align-items-center justify-content-center fw-bold"
                style="width:${size}px;height:${size}px" aria-hidden="true">${escapeHtml(initials(shop.name))}</span>`;
}

/** "★ 4,8 (126 avis)" */
export function ratingStars(rating, count = 0) {
  if (!rating) return '<span class="rating"><span class="rating-count">Nouvelle boutique</span></span>';
  const value = Number(rating).toLocaleString(CONFIG.LOCALE, { minimumFractionDigits: 1 });
  return `
    <span class="rating">
      <i class="bi bi-star-fill" aria-hidden="true"></i>
      <span><span class="visually-hidden">Note :</span>${value}<span class="visually-hidden"> sur 5</span></span>
      <span class="rating-count">(${count} avis)</span>
    </span>`;
}

export function deliveryBadge(delivery) {
  return delivery?.available
    ? '<span class="badge-soft is-success"><i class="bi bi-truck" aria-hidden="true"></i> Livraison</span>'
    : '<span class="badge-soft"><i class="bi bi-shop" aria-hidden="true"></i> Retrait sur place</span>';
}

/** Round shop logo with a ring, like an Instagram story (home page) */
export function shopBubble(shop) {
  return `
    <a class="shop-bubble" href="shop.html?id=${encodeURIComponent(shop.id)}">
      <span class="shop-bubble__ring">${shopLogo(shop, 68)}</span>
      <span class="shop-bubble__name">${escapeHtml(shop.name)}</span>
    </a>`;
}

/** Big tappable tile for the home page category grid */
export function categoryTile(category) {
  return `
    <a class="category-tile" href="shops.html?category=${encodeURIComponent(category.id)}">
      <i class="bi ${escapeHtml(category.icon)}" aria-hidden="true"></i>
      <span>${escapeHtml(category.name)}</span>
    </a>`;
}

/** Find a category object by id (helper for cards) */
export async function getCategoryMap() {
  const categories = await getCategories();
  return Object.fromEntries(categories.map((c) => [c.id, c]));
}


/* =============================================================
   Feedback: empty state, loading skeleton, toast
   ============================================================= */

/**
 * Message shown when a list is empty or something failed.
 * @param {Object} options { icon, title, text, actionText, actionHref }
 */
export function emptyState({ icon = 'bi-inbox', title, text = '', actionText = '', actionHref = '' }) {
  return `
    <div class="empty-state">
      <i class="bi ${icon}" aria-hidden="true"></i>
      <h2>${escapeHtml(title)}</h2>
      ${text ? `<p>${escapeHtml(text)}</p>` : ''}
      ${actionText ? `<a class="btn btn-primary mt-2" href="${escapeHtml(actionHref)}">${escapeHtml(actionText)}</a>` : ''}
    </div>`;
}

/** Grey placeholder cards shown while products load */
export function productSkeletons(count = 4, colClass = 'col-6 col-md-4 col-lg-3') {
  const one = `
    <div class="${colClass}" aria-hidden="true">
      <div class="skeleton skeleton-media"></div>
      <div class="skeleton skeleton-line is-short"></div>
      <div class="skeleton skeleton-line"></div>
    </div>`;
  return one.repeat(count);
}

/** Grey placeholder cards shown while shops load */
export function shopSkeletons(count = 3, colClass = 'col-12 col-sm-6 col-lg-4') {
  const one = `
    <div class="${colClass}" aria-hidden="true">
      <div class="skeleton" style="aspect-ratio: 16 / 7; border-radius: var(--radius-md) var(--radius-md) 0 0"></div>
      <div class="p-3">
        <div class="skeleton skeleton-line is-short"></div>
        <div class="skeleton skeleton-line"></div>
        <div class="skeleton skeleton-line"></div>
      </div>
    </div>`;
  return one.repeat(count);
}

/* =============================================================
   Forms
   ============================================================= */

/** Show or hide the red error of a field (Bootstrap .is-invalid + aria-invalid) */
export function setFieldError(input, hasError) {
  const invalid = Boolean(hasError);
  input.classList.toggle('is-invalid', invalid);
  input.setAttribute('aria-invalid', invalid);
}

/**
 * Check a list of [input, hasError] pairs: show the errors and
 * put the cursor in the first wrong field. Returns true if all is OK.
 */
export function showFormErrors(checks) {
  checks.forEach(([input, hasError]) => setFieldError(input, hasError));
  const firstError = checks.find(([, hasError]) => hasError);
  firstError?.[0].focus();
  return !firstError;
}

/** Remove a field's error as soon as the user edits it */
export function clearErrorsOnInput(form) {
  form.addEventListener('input', (e) => {
    if (e.target.classList.contains('is-invalid')) setFieldError(e.target, false);
  });
}

/** "Show / hide password" eye buttons: <button data-toggle-password="input-id"> */
export function setupPasswordToggles() {
  document.querySelectorAll('[data-toggle-password]').forEach((button) => {
    const input = document.getElementById(button.dataset.togglePassword);
    button.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-pressed', show);
      button.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
      button.querySelector('i').className = `bi ${show ? 'bi-eye-slash' : 'bi-eye'}`;
    });
  });
}

/** Button in loading state (spinner + text), and back */
export function setButtonLoading(button, isLoading, loadingText = 'Enregistrement…') {
  if (isLoading) {
    button.dataset.label = button.innerHTML;
    button.innerHTML = `<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> ${loadingText}`;
  } else if (button.dataset.label) {
    button.innerHTML = button.dataset.label;
  }
  button.disabled = isLoading;
}

/**
 * Share the current page: native share sheet on phones,
 * "copy link" on computers.
 */
export async function sharePage(title) {
  const url = window.location.href;
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
    } catch {
      // the user closed the share sheet: nothing to do
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast('Lien copié');
  } catch {
    showToast("Le lien n'a pas pu être copié.", 'error');
  }
}

/**
 * Short message at the bottom of the screen.
 * @param {string} message
 * @param {'success' | 'error' | 'info'} type
 */
export function showToast(message, type = 'success') {
  let zone = document.querySelector('.toast-zone');
  if (!zone) {
    zone = document.createElement('div');
    zone.className = 'toast-zone';
    zone.setAttribute('role', 'status');      // screen readers announce new messages
    zone.setAttribute('aria-live', 'polite');
    document.body.append(zone);
  }

  const icons = { success: 'bi-check-circle-fill', error: 'bi-exclamation-circle-fill', info: 'bi-info-circle-fill' };
  const toast = document.createElement('div');
  toast.className = `toast-msg is-${type}`;
  toast.innerHTML = `<i class="bi ${icons[type]}" aria-hidden="true"></i><span>${escapeHtml(message)}</span>`;
  zone.append(toast);

  // Fade out, then remove
  setTimeout(() => toast.classList.add('is-leaving'), 3000);
  setTimeout(() => toast.remove(), 3300);
}
