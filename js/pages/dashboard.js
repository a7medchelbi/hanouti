/* =============================================================
   dashboard.js: dashboard.html (seller space)
   -------------------------------------------------------------
   Entry point. It checks who is logged in, loads the shop, then
   starts the three tab modules (in js/pages/dashboard/):
     orders.js         received orders + status changes
     products.js       add / edit / delete products
     shop-settings.js  shop info, images, social links, delivery
   They share one `state` object and call refreshSummary()
   after a change, so the header, numbers and checklist update.
   ============================================================= */

import { getShopByOwner, getCategories, logout } from '../api.js';
import { initLayout, shopLogo, emptyState, showToast } from '../components.js';
import { escapeHtml, formatPrice, getParam } from '../utils.js';
import { CONFIG } from '../config.js';
import { setupOrders } from './dashboard/orders.js';
import { setupProducts } from './dashboard/products.js';
import { setupShopSettings } from './dashboard/shop-settings.js';

const messageBox = document.getElementById('dash-message');
const dashboard = document.getElementById('dashboard');

// Shared by all the modules
const state = {
  shop: null,
  categories: [],
  orders: [],
  products: [],
};

let products; // the products module (used by the checklist)

init();

async function init() {
  const user = await initLayout();

  // Guard: only logged-in sellers can be here
  if (!user) {
    location.replace('login.html?next=dashboard.html');
    return;
  }
  if (user.role !== 'seller') {
    showCustomerMessage();
    return;
  }

  try {
    [state.shop, state.categories] = await Promise.all([getShopByOwner(user.id), getCategories()]);
    if (!state.shop) throw new Error('Aucune boutique liée à ce compte.');
  } catch (error) {
    console.error(error);
    messageBox.removeAttribute('aria-busy');
    messageBox.innerHTML = emptyState({
      icon: 'bi-exclamation-circle',
      title: "L'espace vendeur ne s'est pas chargé",
      text: 'Rechargez la page. Si le problème continue, reconnectez-vous.',
    });
    return;
  }

  messageBox.hidden = true;
  dashboard.hidden = false;

  const orders = setupOrders(state, refreshSummary);
  products = setupProducts(state, refreshSummary);
  setupShopSettings(state, refreshSummary);
  setupTabs();

  await Promise.all([orders.load(), products.load()]);
  refreshSummary();

  // Coming from register.html
  if (getParam('welcome')) {
    showToast('Votre boutique est créée. Complétez-la pour la rendre visible.');
    history.replaceState(null, '', location.pathname + location.hash);
  }
}

/** Header, key numbers, checklist and "new orders" badge */
function refreshSummary() {
  const { shop, orders } = state;
  document.title = `${shop.name} : espace vendeur | ${CONFIG.APP_NAME}`;
  document.getElementById('dash-logo').innerHTML = shopLogo(shop, 56);
  document.getElementById('dash-shop-name').textContent = shop.name;
  document.getElementById('view-shop-link').href = `shop.html?id=${encodeURIComponent(shop.id)}`;

  const newCount = orders.filter((o) => o.status === 'new').length;
  const delivered = orders.filter((o) => o.status === 'delivered').reduce((sum, o) => sum + o.total, 0);
  document.getElementById('dash-stats').innerHTML = `
    <div class="stat"><span class="stat__value">${newCount}</span> <span class="stat__label">Nouvelle${newCount > 1 ? 's' : ''} commande${newCount > 1 ? 's' : ''}</span></div>
    <div class="stat"><span class="stat__value">${state.products.length}</span> <span class="stat__label">Produits en ligne</span></div>
    <div class="stat"><span class="stat__value">${formatPrice(delivered)}</span> <span class="stat__label">Ventes livrées</span></div>`;

  const badge = document.getElementById('new-orders-badge');
  badge.textContent = newCount;
  badge.hidden = newCount === 0;

  renderOnboarding();
}

/** "Your shop is almost ready" checklist, hidden once everything is done */
function renderOnboarding() {
  const { shop } = state;
  const steps = [
    { done: Boolean(shop.bio), label: 'Ajouter une présentation', tab: 'shop', focus: 'shop-bio' },
    { done: Boolean(shop.logo), label: 'Ajouter votre logo', tab: 'shop', focus: 'logo-input' },
    { done: Boolean(shop.whatsapp), label: 'Indiquer votre numéro WhatsApp', tab: 'shop', focus: 'shop-whatsapp' },
    { done: state.products.length > 0, label: 'Ajouter votre premier produit', tab: 'products', action: 'add-product' },
  ];
  const box = document.getElementById('onboarding');
  if (steps.every((s) => s.done)) {
    box.innerHTML = '';
    return;
  }

  box.innerHTML = `
    <section class="onboarding" aria-labelledby="onboarding-title">
      <h2 id="onboarding-title">Votre boutique est presque prête</h2>
      <ul>
        ${steps.map((s, i) => (s.done
          ? `<li class="is-done"><i class="bi bi-check-circle-fill" aria-hidden="true"></i> ${escapeHtml(s.label)} <span class="visually-hidden">(fait)</span></li>`
          : `<li><i class="bi bi-circle" aria-hidden="true"></i> <button class="btn btn-link" type="button" data-step="${i}">${escapeHtml(s.label)}</button></li>`)).join('')}
      </ul>
    </section>`;

  box.querySelectorAll('[data-step]').forEach((button) => {
    button.addEventListener('click', () => {
      const step = steps[button.dataset.step];
      showTab(step.tab);
      if (step.action === 'add-product') products.openForm(null);
      if (step.focus) setTimeout(() => document.getElementById(step.focus)?.focus(), 200);
    });
  });
}

/* ---------- Tabs: Bootstrap tab plugin + the URL hash (#orders, #products, #shop) ---------- */
function setupTabs() {
  document.querySelectorAll('.dash-tabs [data-bs-toggle="tab"]').forEach((tabButton) => {
    // Remember the open tab in the URL, so a reload keeps it
    tabButton.addEventListener('shown.bs.tab', () => {
      history.replaceState(null, '', `${location.search}#${tabButton.dataset.hash}`);
    });
  });
  const hash = location.hash.slice(1);
  if (hash) showTab(hash);
}

function showTab(name) {
  const tabButton = document.querySelector(`.dash-tabs [data-hash="${name}"]`);
  if (tabButton) window.bootstrap.Tab.getOrCreateInstance(tabButton).show();
}

/** A customer account opened the seller space */
function showCustomerMessage() {
  messageBox.removeAttribute('aria-busy');
  messageBox.innerHTML = `
    ${emptyState({
      icon: 'bi-shop',
      title: 'Cet espace est réservé aux vendeurs',
      text: 'Vous êtes connecté avec un compte client. Pour vendre, créez un compte vendeur : c\'est gratuit.',
    })}
    <div class="text-center">
      <button class="btn btn-primary" type="button" id="switch-account">Créer un compte vendeur</button>
    </div>`;
  document.getElementById('switch-account').addEventListener('click', async () => {
    await logout();
    location.href = 'register.html?role=seller';
  });
}
