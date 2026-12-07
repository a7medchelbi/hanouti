/* =============================================================
   cart.js: cart.html
   -------------------------------------------------------------
   Step 1: cart grouped by shop + customer details form.
   Step 2 (cart.html?orders=…): one order per shop was saved,
           the customer sends each one on WhatsApp.
   Why one WhatsApp button per shop? Browsers block a page that
   opens several tabs at once, so each message needs its own click.
   ============================================================= */

import {
  getCartByShop, updateCartQty, removeFromCart, clearCart, createOrder, getOrdersByIds,
  markOrderSent, getShopById, getSavedCustomer, saveCustomer, forgetCustomer,
} from '../api.js';
import {
  initLayout, shopLogo, deliveryBadge, emptyState, showToast,
  showFormErrors, clearErrorsOnInput, setButtonLoading,
} from '../components.js';
import {
  escapeHtml, formatPrice, getParam, normalizePhone, formatPhone, orderMessage, orderRef, whatsappLink,
} from '../utils.js';
import { CONFIG } from '../config.js';

const PLACEHOLDER_IMG = 'assets/images/placeholder.svg';

// Page elements
const cartView = document.getElementById('cart-view');
const confirmationView = document.getElementById('confirmation-view');
const groupsBox = document.getElementById('cart-groups');
const subtitle = document.getElementById('cart-subtitle');
const checkoutCol = document.getElementById('checkout-col');
const form = document.getElementById('checkout-form');
const summaryBox = document.getElementById('checkout-summary');
const checkoutBtn = document.getElementById('checkout-btn');
const addressGroup = document.getElementById('address-group');
const checkoutBar = document.getElementById('checkout-bar');
const checkoutBarTotal = document.getElementById('checkout-bar-total');
const inputs = {
  name: document.getElementById('customer-name'),
  phone: document.getElementById('customer-phone'),
  city: document.getElementById('customer-city'),
  address: document.getElementById('customer-address'),
  note: document.getElementById('customer-note'),
  remember: document.getElementById('remember-me'),
};

let groups = []; // current cart, grouped by shop

init();

async function init() {
  const user = await initLayout();

  // Coming back to the confirmation screen (e.g. after a reload)
  const orderIds = getParam('orders');
  if (orderIds) {
    showConfirmation(orderIds.split(','));
    return;
  }

  document.getElementById('city-list').innerHTML =
    CONFIG.CITIES.map((city) => `<option value="${escapeHtml(city)}">`).join('');
  await prefillForm(user);
  setupCartEvents();
  setupCheckout();
  setupCheckoutBar();
  await renderCart();
}


/* =============================================================
   Step 1: the cart
   ============================================================= */

async function renderCart() {
  try {
    groups = await getCartByShop();
  } catch (error) {
    console.error(error);
    groupsBox.innerHTML = emptyState({
      icon: 'bi-wifi-off',
      title: "Le panier ne s'est pas chargé",
      text: 'Rechargez la page pour réessayer.',
    });
    return;
  } finally {
    groupsBox.removeAttribute('aria-busy');
  }

  if (groups.length === 0) {
    subtitle.textContent = '';
    checkoutCol.hidden = true;
    checkoutBar.hidden = true;
    groupsBox.innerHTML = emptyState({
      icon: 'bi-bag',
      title: 'Votre panier est vide',
      text: 'Ajoutez des produits de une ou plusieurs boutiques, puis revenez ici pour commander.',
      actionText: 'Voir les boutiques',
      actionHref: 'shops.html',
    });
    return;
  }

  const itemCount = groups.reduce((sum, g) => sum + g.items.reduce((s, i) => s + i.qty, 0), 0);
  subtitle.textContent = `${plural(itemCount, 'article')} de ${plural(groups.length, 'boutique')}. `
    + (groups.length > 1 ? 'Chaque boutique livre séparément.' : '');

  groupsBox.innerHTML = groups.map(groupHTML).join('');
  summaryBox.innerHTML = summaryHTML();
  checkoutBarTotal.textContent = formatPrice(groups.reduce((sum, g) => sum + g.total, 0));
  checkoutCol.hidden = false;
  checkoutBar.hidden = false;

  // The address is only needed if at least one shop delivers
  const needsAddress = groups.some((g) => g.shop.delivery.available);
  addressGroup.hidden = !needsAddress;
  inputs.address.required = needsAddress;
}

function groupHTML(group) {
  const { shop } = group;
  return `
    <section class="cart-group" aria-labelledby="group-${shop.id}">
      <header class="cart-group__header">
        ${shopLogo(shop, 40)}
        <h2 class="cart-group__name" id="group-${shop.id}">
          <a href="shop.html?id=${encodeURIComponent(shop.id)}">${escapeHtml(shop.name)}</a>
        </h2>
        ${deliveryBadge(shop.delivery)}
      </header>

      <ul class="cart-items">${group.items.map(itemHTML).join('')}</ul>

      <div class="cart-group__totals">
        <div class="totals-row"><span>Sous-total</span><span>${formatPrice(group.subtotal)}</span></div>
        <div class="totals-row">
          <span>Livraison</span>
          <span>${shop.delivery.available ? formatPrice(group.deliveryFee) : `Retrait à ${escapeHtml(shop.city)}`}</span>
        </div>
        <div class="totals-row is-total"><span>Total ${escapeHtml(shop.name)}</span><span>${formatPrice(group.total)}</span></div>
      </div>
    </section>`;
}

function itemHTML(item) {
  const { product } = item;
  const options = [item.size && `Taille ${item.size}`, item.color].filter(Boolean).join(', ');
  const link = `product.html?id=${encodeURIComponent(product.id)}`;
  const name = escapeHtml(product.name);

  return `
    <li class="cart-item">
      <!-- The photo link is hidden from keyboard/screen readers: the name link goes to the same page -->
      <a class="cart-item__img" href="${link}" tabindex="-1" aria-hidden="true">
        <img src="${escapeHtml(product.images[0] || PLACEHOLDER_IMG)}" alt="" loading="lazy"
             onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
      </a>
      <div class="cart-item__info">
        <a class="cart-item__name" href="${link}">${name}</a>
        ${options ? `<p class="cart-item__meta">${escapeHtml(options)}</p>` : ''}
        <p class="cart-item__meta">${formatPrice(product.price)} l'unité</p>
      </div>
      <button class="btn btn-ghost btn-icon cart-item__remove" type="button"
              data-action="remove" data-id="${item.id}" aria-label="Retirer ${name} du panier">
        <i class="bi bi-trash3" aria-hidden="true"></i>
      </button>
      <div class="cart-item__bottom">
        <div class="qty-stepper" role="group" aria-label="Quantité de ${name}">
          <button type="button" data-action="dec" data-id="${item.id}" aria-label="Diminuer" ${item.qty <= 1 ? 'disabled' : ''}>−</button>
          <input type="number" inputmode="numeric" min="1" max="${product.stock}" value="${item.qty}"
                 data-action="qty" data-id="${item.id}" aria-label="Quantité">
          <button type="button" data-action="inc" data-id="${item.id}" aria-label="Augmenter" ${item.qty >= product.stock ? 'disabled' : ''}>+</button>
        </div>
        <span class="price">${formatPrice(item.lineTotal)}</span>
      </div>
    </li>`;
}

function summaryHTML() {
  const grandTotal = groups.reduce((sum, g) => sum + g.total, 0);
  return `
    ${groups.map((g) => `
      <div class="totals-row"><span>${escapeHtml(g.shop.name)}</span><span>${formatPrice(g.total)}</span></div>`).join('')}
    <div class="totals-row is-total"><span>Total</span><span>${formatPrice(grandTotal)}</span></div>`;
}

/**
 * Phones: the form sits below the items. A bar fixed at the bottom shows
 * the total and a "Commander" button while the form is off screen.
 * IntersectionObserver tells us when the form enters or leaves the screen.
 */
function setupCheckoutBar() {
  const observer = new IntersectionObserver(([entry]) => {
    checkoutBar.classList.toggle('is-hidden', entry.isIntersecting);
  });
  observer.observe(checkoutCol);

  document.getElementById('checkout-bar-btn').addEventListener('click', () => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('checkout-title').scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    inputs.name.focus({ preventScroll: true }); // keyboard users land in the first field
  });
}

/** + / − / remove / typed quantity (one listener for the whole cart = event delegation) */
function setupCartEvents() {
  groupsBox.addEventListener('click', async (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    const item = findItem(id);
    if (!item) return;

    if (action === 'inc') await updateCartQty(id, item.qty + 1);
    if (action === 'dec') await updateCartQty(id, item.qty - 1);
    if (action === 'remove') {
      await removeFromCart(id);
      showToast(`Retiré du panier : ${item.product.name}`, 'info');
    }
    await rerenderKeepingFocus(action, id);
  });

  groupsBox.addEventListener('change', async (e) => {
    if (e.target.dataset.action !== 'qty') return;
    await updateCartQty(e.target.dataset.id, Number(e.target.value));
    await rerenderKeepingFocus('qty', e.target.dataset.id);
  });
}

function findItem(itemId) {
  for (const group of groups) {
    const item = group.items.find((i) => i.id === itemId);
    if (item) return item;
  }
  return null;
}

/**
 * Re-render, then put the keyboard focus back on the same control
 * (otherwise keyboard users would be sent back to the top of the page).
 */
async function rerenderKeepingFocus(action, itemId) {
  await renderCart();
  const same = groupsBox.querySelector(`[data-action="${action}"][data-id="${itemId}"]:not(:disabled)`);
  const fallback = groupsBox.querySelector(`[data-action="qty"][data-id="${itemId}"]`)
    || groupsBox.querySelector('.cart-item__name, .empty-state a');
  (same || fallback)?.focus();
}


/* =============================================================
   Checkout form
   ============================================================= */

async function prefillForm(user) {
  // Saved details first, otherwise the logged-in account
  const saved = (await getSavedCustomer()) || (user && { name: user.name, phone: user.phone, city: user.city });
  if (!saved) return;
  inputs.name.value = saved.name || '';
  inputs.phone.value = saved.phone ? formatPhone(saved.phone) : '';
  inputs.city.value = saved.city || '';
  inputs.address.value = saved.address || '';
}

function setupCheckout() {
  clearErrorsOnInput(form); // remove the red error as soon as the user corrects the field

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const customer = validateForm();
    if (!customer) return;

    setButtonLoading(checkoutBtn, true);
    try {
      groups = await getCartByShop(); // re-read: the cart may have changed in another tab
      const note = inputs.note.value.trim();

      // One order per shop
      const orders = [];
      for (const group of groups) {
        orders.push(await createOrder({
          shopId: group.shop.id,
          items: group.items.map(({ productId, size, color, qty }) => ({ productId, size, color, qty })),
          customer,
          note,
        }));
      }

      if (inputs.remember.checked) await saveCustomer(customer);
      else await forgetCustomer();
      await clearCart();

      const ids = orders.map((o) => o.id);
      history.replaceState(null, '', `?orders=${ids.join(',')}`); // reload-safe confirmation
      showConfirmation(ids);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setButtonLoading(checkoutBtn, false);
    }
  });
}

/** Check every field. Returns the customer object, or null if something is wrong. */
function validateForm() {
  const name = inputs.name.value.trim();
  const phone = normalizePhone(inputs.phone.value);
  const city = inputs.city.value.trim();
  const address = inputs.address.value.trim();

  // Shows the errors and focuses the first wrong field
  // (screen readers then read its message, linked with aria-describedby)
  const isValid = showFormErrors([
    [inputs.name, name.length < 2],
    [inputs.phone, !phone],
    [inputs.city, city.length < 2],
    [inputs.address, inputs.address.required && address.length < 5],
  ]);
  return isValid ? { name, phone, city, address } : null;
}


/* =============================================================
   Step 2: confirmation + WhatsApp buttons
   ============================================================= */

async function showConfirmation(orderIds) {
  cartView.hidden = true;
  confirmationView.hidden = false;
  confirmationView.innerHTML = '<div class="confirmation"><div class="skeleton" style="height: 240px"></div></div>';

  const orders = await getOrdersByIds(orderIds);
  if (orders.length === 0) {
    confirmationView.innerHTML = emptyState({
      icon: 'bi-receipt',
      title: 'Commande introuvable',
      text: "Ce lien ne correspond à aucune commande enregistrée sur cet appareil.",
      actionText: 'Voir les boutiques',
      actionHref: 'shops.html',
    });
    return;
  }

  const shops = await Promise.all(orders.map((o) => getShopById(o.shopId)));
  document.title = `Commande enregistrée | ${CONFIG.APP_NAME}`;

  const intro = orders.length > 1
    ? `Dernière étape : envoyez la commande à chacune des ${orders.length} boutiques sur WhatsApp. Le message est déjà écrit, il suffit d'appuyer sur « Envoyer » dans WhatsApp.`
    : "Dernière étape : envoyez la commande à la boutique sur WhatsApp. Le message est déjà écrit, il suffit d'appuyer sur « Envoyer » dans WhatsApp.";

  confirmationView.innerHTML = `
    <div class="confirmation">
      <span class="confirmation__icon" aria-hidden="true"><i class="bi bi-check-lg"></i></span>
      <h1 class="h2" id="confirmation-title" tabindex="-1">Commande enregistrée</h1>
      <p class="text-muted mb-4">${intro}</p>

      ${orders.map((order, i) => sendCardHTML(order, shops[i])).join('')}

      <p class="small text-muted mt-4">
        Chaque boutique vous répond sur WhatsApp pour confirmer la disponibilité, le prix final et la livraison.
      </p>
      <a class="btn btn-outline-primary" href="shops.html">Continuer mes achats</a>
    </div>`;

  // Move focus to the title so screen readers announce the new screen
  document.getElementById('confirmation-title').focus();

  confirmationView.querySelectorAll('[data-send]').forEach((link) => {
    link.addEventListener('click', async () => {
      await markOrderSent(link.dataset.send);
      const card = link.closest('.send-card');
      card.classList.add('is-sent');
      card.querySelector('.send-card__sent').hidden = false;
      link.querySelector('span').textContent = 'Renvoyer le message';
    });
  });
}

function sendCardHTML(order, shop) {
  const message = orderMessage({
    shopName: shop.name,
    items: order.items,
    deliveryFee: order.deliveryFee,
    customer: order.customer,
    note: order.note,
    reference: orderRef(order.id),
  });
  const itemCount = order.items.reduce((sum, i) => sum + i.qty, 0);
  const sent = Boolean(order.sentAt);

  return `
    <article class="send-card ${sent ? 'is-sent' : ''}">
      <div class="send-card__head">
        ${shopLogo(shop, 44)}
        <div>
          <h2 class="send-card__title">${escapeHtml(shop.name)}</h2>
          <p class="small text-muted mb-0">
            Commande ${orderRef(order.id)}, ${plural(itemCount, 'article')}, ${formatPrice(order.total)}
          </p>
        </div>
        <span class="badge-soft is-success send-card__sent" ${sent ? '' : 'hidden'}>
          <i class="bi bi-check-lg" aria-hidden="true"></i> Envoyée
        </span>
      </div>
      <a class="btn btn-whatsapp" href="${whatsappLink(shop.whatsapp, message)}" target="_blank" rel="noopener"
         data-send="${order.id}">
        <i class="bi bi-whatsapp" aria-hidden="true"></i>
        <span>${sent ? 'Renvoyer le message' : `Envoyer à ${escapeHtml(shop.name)}`}</span>
      </a>
    </article>`;
}

/** plural(2, 'article') → "2 articles" */
function plural(count, word) {
  return `${count} ${word}${count > 1 ? 's' : ''}`;
}
