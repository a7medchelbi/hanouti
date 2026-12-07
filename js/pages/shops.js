/* =============================================================
   shops.js: shops.html (explore page)
   -------------------------------------------------------------
   Two tabs (shops / products) sharing the same filters.
   The filters live in the URL (?category=bijoux&city=Sfax…) so:
     - links from the home page open with a filter already applied
     - a filtered page can be shared or bookmarked
   ============================================================= */

import { getCategories, getCities, getShops, getProducts } from '../api.js';
import {
  initLayout, shopCard, productCard, shopSkeletons, productSkeletons, emptyState,
} from '../components.js';
import { escapeHtml, debounce } from '../utils.js';
import { CONFIG } from '../config.js';

const SHOP_COL = 'col-12 col-sm-6 col-xl-4';
const PRODUCT_COL = 'col-6 col-md-4';

// Sort options for each tab (first one = default)
const SORTS = {
  shops: [
    { value: 'rating', label: 'Mieux notées' },
    { value: 'newest', label: 'Nouvelles boutiques' },
    { value: 'name', label: 'Nom (A à Z)' },
  ],
  products: [
    { value: 'newest', label: 'Nouveautés' },
    { value: 'price-asc', label: 'Prix croissant' },
    { value: 'price-desc', label: 'Prix décroissant' },
  ],
};

// Page elements
const titleEl = document.getElementById('explore-title');
const countEl = document.getElementById('result-count');
const resultsBox = document.getElementById('results');
const activeFiltersBox = document.getElementById('active-filters');
const filterForm = document.getElementById('filter-form');
const categoryOptions = document.getElementById('category-options');
const citySelect = document.getElementById('city-select');
const deliverySwitch = document.getElementById('delivery-switch');
const sortSelect = document.getElementById('sort-select');
const filterBadge = document.getElementById('filter-badge');
let searchInput; // the navbar search box (exists after initLayout)

// Lookup tables filled once at start
let categoryById = {};
let shopById = {};

/* ---------- State: everything the page shows depends on this ---------- */
const params = new URLSearchParams(location.search);
const state = {
  view: params.get('view') || '', // '' = decide after the first search
  q: params.get('q') || '',
  category: params.get('category') || '',
  city: params.get('city') || '',
  delivery: params.get('delivery') === '1',
  sort: params.get('sort') || '',
};

/** Save the state in the URL without reloading the page */
function saveStateToUrl() {
  const p = new URLSearchParams();
  if (state.view) p.set('view', state.view);
  if (state.q) p.set('q', state.q);
  if (state.category) p.set('category', state.category);
  if (state.city) p.set('city', state.city);
  if (state.delivery) p.set('delivery', '1');
  if (state.sort && state.sort !== SORTS[state.view]?.[0].value) p.set('sort', state.sort);
  const query = p.toString();
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}


/* ---------- Start ---------- */
init();

async function init() {
  await initLayout();
  setupSearchBox();

  const [categories, cities, shops] = await Promise.all([getCategories(), getCities(), getShops()]);
  categoryById = Object.fromEntries(categories.map((c) => [c.id, c]));
  shopById = Object.fromEntries(shops.map((s) => [s.id, s]));

  // Build the filter controls
  categoryOptions.innerHTML = [{ id: '', name: 'Toutes' }, ...categories].map((c, i) => `
    <input class="btn-check" type="radio" name="category" id="cat-${i}" value="${escapeHtml(c.id)}">
    <label class="chip" for="cat-${i}">${escapeHtml(c.name)}</label>`).join('');
  citySelect.insertAdjacentHTML('beforeend',
    cities.map((city) => `<option value="${escapeHtml(city)}">${escapeHtml(city)}</option>`).join(''));

  syncFormWithState();
  setupEvents();
  update();
}

/** The navbar search box becomes a live filter on this page */
function setupSearchBox() {
  searchInput = document.getElementById('site-search-input');
  const searchForm = searchInput.closest('form');
  searchForm.addEventListener('submit', (e) => e.preventDefault());
  searchInput.addEventListener('input', debounce(() => {
    state.q = searchInput.value.trim();
    update();
  }, 300));
}

function setupEvents() {
  // Any filter change → update results
  filterForm.addEventListener('change', () => {
    state.category = filterForm.elements.category.value;
    state.city = citySelect.value;
    state.delivery = deliverySwitch.checked;
    update();
  });
  filterForm.addEventListener('submit', (e) => e.preventDefault());

  document.querySelector('[data-action="clear-filters"]').addEventListener('click', clearFilters);

  // Tabs
  document.querySelectorAll('[data-view]').forEach((tab) => {
    tab.addEventListener('click', () => {
      if (state.view === tab.dataset.view) return;
      state.view = tab.dataset.view;
      state.sort = ''; // each tab has its own sort options
      update();
    });
  });

  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    update();
  });

  // Remove one filter by clicking its chip
  activeFiltersBox.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-remove]');
    if (!chip) return;
    const key = chip.dataset.remove;
    state[key] = key === 'delivery' ? false : '';
    if (key === 'q') searchInput.value = '';
    syncFormWithState();
    update();
  });
}

function clearFilters() {
  Object.assign(state, { q: '', category: '', city: '', delivery: false });
  searchInput.value = '';
  syncFormWithState();
  update();
}

/** Make the form controls show the current state */
function syncFormWithState() {
  const radio = filterForm.querySelector(`input[name="category"][value="${CSS.escape(state.category)}"]`);
  if (radio) radio.checked = true;
  citySelect.value = state.city;
  deliverySwitch.checked = state.delivery;
  searchInput.value = state.q;
}


/* ---------- Search + render ---------- */
let lastRequest = 0;

async function update() {
  // If the user changes filters quickly, only the LAST request is displayed
  const requestId = ++lastRequest;

  resultsBox.setAttribute('aria-busy', 'true');
  resultsBox.innerHTML = state.view === 'products'
    ? productSkeletons(6, PRODUCT_COL)
    : shopSkeletons(3, SHOP_COL);

  const filters = { q: state.q, category: state.category, city: state.city, delivery: state.delivery };
  const shopSort = state.view === 'shops' && state.sort ? state.sort : SORTS.shops[0].value;
  const productSort = state.view === 'products' && state.sort ? state.sort : SORTS.products[0].value;

  try {
    const [shops, products] = await Promise.all([
      getShops({ ...filters, sort: shopSort }),
      getProducts({ ...filters, sort: productSort }),
    ]);
    if (requestId !== lastRequest) return; // a newer search started meanwhile

    // First visit with a search word: open the tab that has results
    if (!state.view) {
      state.view = state.q && products.length > shops.length ? 'products' : 'shops';
    }

    saveStateToUrl();
    renderHeader(shops.length, products.length);
    renderSortOptions();
    renderActiveFilters();
    renderResults(state.view === 'shops' ? shops : products);
  } catch (error) {
    console.error(error);
    resultsBox.innerHTML = emptyState({
      icon: 'bi-wifi-off',
      title: 'Les résultats ne se sont pas chargés',
      text: 'Vérifiez votre connexion puis rechargez la page.',
    });
  } finally {
    resultsBox.removeAttribute('aria-busy');
  }
}

function renderHeader(shopCount, productCount) {
  const isShops = state.view === 'shops';
  const categoryName = categoryById[state.category]?.name;

  let title = isShops ? 'Boutiques' : 'Produits';
  if (categoryName) title = categoryName;
  if (state.q) title = `Résultats pour « ${state.q} »`; //   = non-breaking space
  titleEl.textContent = title;
  document.title = `${title} | ${CONFIG.APP_NAME}`;

  const count = isShops ? shopCount : productCount;
  const noun = isShops ? 'boutique' : 'produit';
  countEl.textContent = `${count} ${noun}${count > 1 ? 's' : ''}`;

  // Tabs: selected state + counts
  document.querySelectorAll('[data-view]').forEach((tab) => {
    tab.setAttribute('aria-pressed', tab.dataset.view === state.view);
  });
  document.querySelector('[data-count="shops"]').textContent = shopCount;
  document.querySelector('[data-count="products"]').textContent = productCount;
}

function renderSortOptions() {
  const options = SORTS[state.view];
  if (!options.some((o) => o.value === state.sort)) state.sort = options[0].value;
  sortSelect.innerHTML = options
    .map((o) => `<option value="${o.value}" ${o.value === state.sort ? 'selected' : ''}>${o.label}</option>`)
    .join('');
}

function renderActiveFilters() {
  const chips = [];
  if (state.q) chips.push({ key: 'q', label: `« ${state.q} »` });
  if (state.category) chips.push({ key: 'category', label: categoryById[state.category]?.name || state.category });
  if (state.city) chips.push({ key: 'city', label: state.city });
  if (state.delivery) chips.push({ key: 'delivery', label: 'Livraison disponible' });

  activeFiltersBox.innerHTML = chips.map((c) => `
    <button class="chip" type="button" data-remove="${c.key}" aria-label="Retirer le filtre ${escapeHtml(c.label)}">
      ${escapeHtml(c.label)} <i class="bi bi-x-lg" aria-hidden="true"></i>
    </button>`).join('');

  // Number on the "Filtres" button (phone), search word not counted
  const panelFilters = chips.filter((c) => c.key !== 'q').length;
  filterBadge.textContent = panelFilters;
  filterBadge.hidden = panelFilters === 0;
}

function renderResults(items) {
  if (items.length === 0) {
    resultsBox.innerHTML = `<div class="col-12">${emptyState({
      icon: 'bi-search',
      title: state.view === 'shops' ? 'Aucune boutique trouvée' : 'Aucun produit trouvé',
      text: 'Essayez un autre mot-clé, ou retirez un filtre.',
    })}</div>`;
    // Offer a "clear filters" button inside the empty state
    if (state.q || state.category || state.city || state.delivery) {
      resultsBox.querySelector('.empty-state').insertAdjacentHTML('beforeend',
        '<button class="btn btn-primary mt-2" type="button" data-action="clear-empty">Effacer les filtres</button>');
      resultsBox.querySelector('[data-action="clear-empty"]').addEventListener('click', clearFilters);
    }
    return;
  }

  resultsBox.innerHTML = state.view === 'shops'
    ? items.map((s) => `<div class="${SHOP_COL}">${shopCard(s, categoryById[s.category])}</div>`).join('')
    : items.map((p) => `<div class="${PRODUCT_COL}">${productCard(p, shopById[p.shopId])}</div>`).join('');
}
