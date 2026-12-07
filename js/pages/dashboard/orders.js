/* =============================================================
   dashboard/orders.js: "Commandes" tab
   List of received orders, filter by status, change the status,
   reply to the customer on WhatsApp.
   ============================================================= */

import { getOrdersByShop, updateOrderStatus } from '../../api.js';
import { emptyState, showToast } from '../../components.js';
import { escapeHtml, formatPrice, formatPhone, orderRef, whatsappLink } from '../../utils.js';
import { CONFIG } from '../../config.js';

const STATUSES = CONFIG.ORDER_STATUSES; // { new: { label, tone }, confirmed: … }

/**
 * @param {Object} state shared dashboard state (shop, orders…)
 * @param {Function} onChange called after a status change
 */
export function setupOrders(state, onChange) {
  const list = document.getElementById('orders-list');
  const filtersBox = document.getElementById('order-filters');
  let filter = 'all';

  async function load() {
    list.innerHTML = '<div class="skeleton" style="height: 180px; border-radius: var(--radius-md)"></div>';
    try {
      state.orders = await getOrdersByShop(state.shop.id);
      render();
    } catch (error) {
      list.innerHTML = emptyState({ icon: 'bi-exclamation-circle', title: 'Les commandes ne se sont pas chargées', text: error.message });
    }
  }

  function render() {
    renderFilters();

    if (state.orders.length === 0) {
      list.innerHTML = emptyState({
        icon: 'bi-receipt',
        title: 'Pas encore de commande',
        text: 'Partagez le lien de votre boutique sur Instagram, Facebook ou TikTok : les commandes de vos clients apparaîtront ici.',
      });
      return;
    }

    const shown = filter === 'all' ? state.orders : state.orders.filter((o) => o.status === filter);
    list.innerHTML = shown.length
      ? shown.map((order) => orderCardHTML(order, state.shop)).join('')
      : emptyState({ icon: 'bi-funnel', title: `Aucune commande « ${STATUSES[filter].label.toLowerCase()} »` });
  }

  /** Chips: Toutes (4) / Nouvelle (2) / Confirmée (1)… */
  function renderFilters() {
    const options = [['all', 'Toutes'], ...Object.entries(STATUSES).map(([key, s]) => [key, s.label])];
    filtersBox.innerHTML = options.map(([key, label]) => {
      const count = key === 'all' ? state.orders.length : state.orders.filter((o) => o.status === key).length;
      return `<button class="chip" type="button" data-filter="${key}" aria-pressed="${filter === key}">
                ${label} <span class="text-muted">${count}</span>
              </button>`;
    }).join('');
  }

  filtersBox.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-filter]');
    if (!chip) return;
    filter = chip.dataset.filter;
    render();
    filtersBox.querySelector(`[data-filter="${filter}"]`).focus();
  });

  // Status <select> in each card (event delegation)
  list.addEventListener('change', async (e) => {
    const select = e.target.closest('select[data-order]');
    if (!select) return;
    const orderId = select.dataset.order;
    try {
      const updated = await updateOrderStatus(orderId, select.value);
      state.orders = state.orders.map((o) => (o.id === orderId ? updated : o));
      render();
      list.querySelector(`select[data-order="${orderId}"]`)?.focus();
      showToast(`Commande ${orderRef(orderId)} : ${STATUSES[updated.status].label.toLowerCase()}`);
      onChange();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  return { load };
}

function orderCardHTML(order, shop) {
  const ref = orderRef(order.id);
  const status = STATUSES[order.status];
  const { customer } = order;
  const date = new Date(order.createdAt).toLocaleString(CONFIG.LOCALE, {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', // 18:20, not 06:20 PM
  });
  const replyMessage = `Bonjour ${customer.name}, ici ${shop.name}. Merci pour votre commande ${ref} (${formatPrice(order.total)}).`;
  const address = [customer.address, customer.city].filter(Boolean).join(', ');

  return `
    <article class="order-card ${order.status === 'new' ? 'is-new' : ''}" aria-labelledby="order-${order.id}">
      <header class="order-card__head">
        <div>
          <h3 class="order-card__ref" id="order-${order.id}">Commande ${ref}</h3>
          <p class="small text-muted mb-0">${date}</p>
        </div>
        <span class="badge-soft is-${status.tone}">${status.label}</span>
      </header>

      <div class="order-card__body row g-3">
        <div class="col-md-6">
          <h4>Client</h4>
          <p class="fw-semibold">${escapeHtml(customer.name)}</p>
          <p><a href="tel:+${escapeHtml(customer.phone)}">${escapeHtml(formatPhone(customer.phone))}</a></p>
          <p class="text-muted">${address ? escapeHtml(address) : 'Retrait sur place'}</p>
          ${order.note ? `<p class="mt-2"><i class="bi bi-chat-left-text" aria-hidden="true"></i> ${escapeHtml(order.note)}</p>` : ''}
        </div>
        <div class="col-md-6">
          <h4>Articles</h4>
          <ul class="order-items">
            ${order.items.map((item) => {
              const options = [item.size && `taille ${item.size}`, item.color].filter(Boolean).join(', ');
              return `<li><span>${item.qty} x ${escapeHtml(item.name)}${options ? ` <span class="text-muted">(${escapeHtml(options)})</span>` : ''}</span>
                          <span>${formatPrice(item.price * item.qty)}</span></li>`;
            }).join('')}
            ${order.deliveryFee ? `<li class="text-muted"><span>Livraison</span><span>${formatPrice(order.deliveryFee)}</span></li>` : ''}
          </ul>
          <p class="d-flex justify-content-between fw-bold mb-0"><span>Total</span><span>${formatPrice(order.total)}</span></p>
        </div>
      </div>

      <footer class="order-card__foot">
        <div class="order-status">
          <label class="small fw-semibold" for="status-${order.id}">Statut</label>
          <select class="form-select" id="status-${order.id}" data-order="${order.id}">
            ${Object.entries(STATUSES).map(([key, s]) =>
              `<option value="${key}" ${key === order.status ? 'selected' : ''}>${s.label}</option>`).join('')}
          </select>
        </div>
        <div class="d-flex flex-wrap align-items-center gap-2">
          ${order.sentAt ? '<span class="small text-muted"><i class="bi bi-whatsapp" aria-hidden="true"></i> Envoyée par le client sur WhatsApp</span>' : ''}
          <a class="btn btn-whatsapp btn-sm" href="${whatsappLink(customer.phone, replyMessage)}" target="_blank" rel="noopener">
            <i class="bi bi-whatsapp" aria-hidden="true"></i> Répondre<span class="visually-hidden"> à ${escapeHtml(customer.name)}</span>
          </a>
        </div>
      </footer>
    </article>`;
}
