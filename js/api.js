/* =============================================================
   api.js: the ONLY file that reads or writes data.
   -------------------------------------------------------------
   Today:  JSON files in /data are copied into localStorage on the
           first visit, then everything is read/written there.
   Later:  replace the inside of each function with a fetch() call
           to a real backend (Node/Express, Firebase…).
           Pages only call these functions, so they won't change.

   Every function is async (returns a Promise) on purpose:
   a real server is async too, so pages already use `await`.
   Errors are thrown as Error objects with a French message
   that pages can show directly to the user.
   ============================================================= */

import { CONFIG } from './config.js';
import { generateId, normalizeText } from './utils.js';

const KEYS = CONFIG.STORAGE_KEYS;


/* =============================================================
   1. Private helpers (not exported)
   ============================================================= */

/** Read and parse a JSON value from localStorage */
function read(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/** Save a value to localStorage as JSON */
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage holds about 5 MB: photos can fill it up
    throw new Error("L'espace de stockage du navigateur est plein. Supprimez des photos ou des produits, puis réessayez.");
  }
}

/** Imitate network time so loading states are visible */
function fakeNetwork() {
  return new Promise((resolve) => setTimeout(resolve, CONFIG.FAKE_DELAY_MS));
}

async function loadJSON(fileName) {
  const response = await fetch(`data/${fileName}`);
  if (!response.ok) throw new Error(`Impossible de charger ${fileName}`);
  return response.json();
}

/**
 * Copy the seed data from /data into localStorage, once.
 * It runs again only when CONFIG.DATA_VERSION changes.
 * The cart and the session are kept.
 */
let seedPromise = null;
function seedIfNeeded() {
  if (localStorage.getItem(KEYS.dataVersion) === String(CONFIG.DATA_VERSION)) {
    return Promise.resolve();
  }
  // If several functions are called at the same time, seed only once
  if (!seedPromise) {
    seedPromise = (async () => {
      const [categories, shops, products, users, orders] = await Promise.all([
        loadJSON('categories.json'),
        loadJSON('shops.json'),
        loadJSON('products.json'),
        loadJSON('users.json'),
        loadJSON('orders.json'),
      ]);
      write(KEYS.categories, categories);
      write(KEYS.shops, shops);
      write(KEYS.products, products);
      write(KEYS.users, users);
      write(KEYS.orders, orders);
      localStorage.setItem(KEYS.dataVersion, String(CONFIG.DATA_VERSION));
    })().finally(() => {
      seedPromise = null;
    });
  }
  return seedPromise;
}

/** Called at the start of every "server" function */
async function ready() {
  await seedIfNeeded();
  await fakeNetwork();
}

/** True if the text matches the search query (accents and case ignored) */
function matchesQuery(query, ...fields) {
  const q = normalizeText(query).trim();
  if (!q) return true;
  return fields.some((field) => normalizeText(field).includes(q));
}

/** Never send passwords to the pages */
function withoutPassword(user) {
  if (!user) return null;
  const { password, ...safeUser } = user;
  return safeUser;
}

/**
 * Check that the logged-in user owns this shop.
 * A real backend MUST do this check on the server too.
 */
function assertShopOwner(shopId) {
  const userId = localStorage.getItem(KEYS.session);
  const shop = read(KEYS.shops).find((s) => s.id === shopId);
  if (!shop) throw new Error('Boutique introuvable.');
  if (!userId || shop.ownerId !== userId) {
    throw new Error("Vous n'avez pas accès à cette boutique.");
  }
  return shop;
}


/* =============================================================
   2. Categories
   ============================================================= */

export async function getCategories() {
  await ready();
  return read(KEYS.categories);
}


/* =============================================================
   3. Shops
   ============================================================= */

/**
 * List shops, with optional filters.
 * @param {Object} filters { q, category, city, delivery (true = delivery only), sort: 'rating' | 'newest' | 'name' }
 */
export async function getShops({ q = '', category = '', city = '', delivery = false, sort = 'rating' } = {}) {
  await ready();
  let shops = read(KEYS.shops);

  if (q) shops = shops.filter((s) => matchesQuery(q, s.name, s.bio, s.city));
  if (category) shops = shops.filter((s) => s.category === category);
  if (city) shops = shops.filter((s) => s.city === city);
  if (delivery) shops = shops.filter((s) => s.delivery.available);

  if (sort === 'rating') shops.sort((a, b) => b.rating - a.rating);
  if (sort === 'newest') shops.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === 'name') shops.sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  return shops;
}

export async function getShopById(id) {
  await ready();
  return read(KEYS.shops).find((s) => s.id === id) || null;
}

/** Shops marked "featured" (best rated first) */
export async function getFeaturedShops(limit = 4) {
  const shops = await getShops({ sort: 'rating' });
  return shops.filter((s) => s.featured).slice(0, limit);
}

/** List of cities that have at least one shop (for the city filter) */
export async function getCities() {
  await ready();
  const cities = read(KEYS.shops).map((s) => s.city);
  return [...new Set(cities)].sort((a, b) => a.localeCompare(b, 'fr'));
}

/** The shop belonging to a seller account */
export async function getShopByOwner(userId) {
  await ready();
  return read(KEYS.shops).find((s) => s.ownerId === userId) || null;
}

/** Seller edits their shop info */
export async function updateShop(shopId, changes) {
  await ready();
  assertShopOwner(shopId);
  const shops = read(KEYS.shops);
  const index = shops.findIndex((s) => s.id === shopId);
  // id and ownerId can never be changed
  shops[index] = { ...shops[index], ...changes, id: shopId, ownerId: shops[index].ownerId };
  write(KEYS.shops, shops);
  return shops[index];
}


/* =============================================================
   4. Products
   ============================================================= */

/**
 * List products, with optional filters.
 * city and delivery filter by the product's SHOP (where it ships from).
 * @param {Object} filters { q, category, shopId, city, delivery, sort: 'newest' | 'price-asc' | 'price-desc', limit }
 */
export async function getProducts({ q = '', category = '', shopId = '', city = '', delivery = false, sort = 'newest', limit = 0 } = {}) {
  await ready();
  let products = read(KEYS.products);

  if (q) products = products.filter((p) => matchesQuery(q, p.name, p.description));
  if (category) products = products.filter((p) => p.category === category);
  if (shopId) products = products.filter((p) => p.shopId === shopId);

  if (city || delivery) {
    // ids of the shops that match, then keep only their products
    const okShopIds = read(KEYS.shops)
      .filter((s) => (!city || s.city === city) && (!delivery || s.delivery.available))
      .map((s) => s.id);
    products = products.filter((p) => okShopIds.includes(p.shopId));
  }

  if (sort === 'newest') products.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === 'price-asc') products.sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') products.sort((a, b) => b.price - a.price);

  return limit ? products.slice(0, limit) : products;
}

export async function getProductById(id) {
  await ready();
  return read(KEYS.products).find((p) => p.id === id) || null;
}

export async function getProductsByShop(shopId) {
  return getProducts({ shopId });
}

export async function getNewProducts(limit = 8) {
  return getProducts({ sort: 'newest', limit });
}

/** Search shops and products at the same time (navbar search) */
export async function searchAll(query) {
  const [shops, products] = await Promise.all([getShops({ q: query }), getProducts({ q: query })]);
  return { shops, products };
}

export async function createProduct(shopId, data) {
  await ready();
  const shop = assertShopOwner(shopId);
  const product = {
    id: generateId('p'),
    shopId,
    name: data.name,
    description: data.description || '',
    price: Number(data.price),
    oldPrice: data.oldPrice ? Number(data.oldPrice) : null,
    images: data.images?.length ? data.images : [],
    category: data.category || shop.category,
    variants: { sizes: data.variants?.sizes || [], colors: data.variants?.colors || [] },
    stock: Number(data.stock ?? 1),
    createdAt: new Date().toISOString(),
  };
  const products = read(KEYS.products);
  products.push(product);
  write(KEYS.products, products);
  return product;
}

export async function updateProduct(productId, changes) {
  await ready();
  const products = read(KEYS.products);
  const index = products.findIndex((p) => p.id === productId);
  if (index === -1) throw new Error('Produit introuvable.');
  assertShopOwner(products[index].shopId);
  // id, shopId and createdAt can never be changed
  const { id, shopId, createdAt } = products[index];
  products[index] = { ...products[index], ...changes, id, shopId, createdAt };
  write(KEYS.products, products);
  return products[index];
}

export async function deleteProduct(productId) {
  await ready();
  const products = read(KEYS.products);
  const product = products.find((p) => p.id === productId);
  if (!product) throw new Error('Produit introuvable.');
  assertShopOwner(product.shopId);
  write(KEYS.products, products.filter((p) => p.id !== productId));
  return true;
}


/* =============================================================
   5. Cart
   -------------------------------------------------------------
   Cart item: { id, productId, shopId, size, color, qty }
   The cart lives on the device, so there is no fake network delay.
   Every change fires a "cart:updated" event so the navbar badge
   can refresh itself.
   ============================================================= */

function saveCart(cart) {
  write(KEYS.cart, cart);
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  window.dispatchEvent(new CustomEvent('cart:updated', { detail: { count } }));
}

export async function getCart() {
  return read(KEYS.cart);
}

export async function getCartCount() {
  return read(KEYS.cart).reduce((sum, item) => sum + item.qty, 0);
}

/** Add a product (with its chosen size/color). Same choice twice = quantity +1 */
export async function addToCart({ productId, size = null, color = null, qty = 1 }) {
  await seedIfNeeded();
  const product = read(KEYS.products).find((p) => p.id === productId);
  if (!product) throw new Error('Produit introuvable.');

  if (product.stock <= 0) throw new Error('Ce produit est épuisé.');

  const cart = read(KEYS.cart);
  const existing = cart.find((i) => i.productId === productId && i.size === size && i.color === color);
  if (existing) {
    existing.qty = clampQty(existing.qty + qty, product.stock);
  } else {
    cart.push({ id: generateId('c'), productId, shopId: product.shopId, size, color, qty: clampQty(qty, product.stock) });
  }
  saveCart(cart);
  return cart;
}

/** Quantity between 1 and the stock */
function clampQty(qty, stock) {
  return Math.min(Math.max(1, Math.floor(qty) || 1), Math.max(stock, 1));
}

export async function updateCartQty(itemId, qty) {
  await seedIfNeeded();
  const cart = read(KEYS.cart);
  const item = cart.find((i) => i.id === itemId);
  if (!item) return cart;
  const product = read(KEYS.products).find((p) => p.id === item.productId);
  item.qty = clampQty(qty, product?.stock ?? 1);
  saveCart(cart);
  return cart;
}

export async function removeFromCart(itemId) {
  const cart = read(KEYS.cart).filter((i) => i.id !== itemId);
  saveCart(cart);
  return cart;
}

/** Empty the cart, or only one shop's items (after ordering from that shop) */
export async function clearCart(shopId = null) {
  const cart = shopId ? read(KEYS.cart).filter((i) => i.shopId !== shopId) : [];
  saveCart(cart);
  return cart;
}

/**
 * Cart grouped by shop, with product details and totals.
 * Returns: [{ shop, items: [{ ...item, product, lineTotal }], subtotal, deliveryFee, total }]
 */
export async function getCartByShop() {
  await seedIfNeeded();
  const products = read(KEYS.products);
  const shops = read(KEYS.shops);
  const groups = [];

  for (const item of read(KEYS.cart)) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) continue; // product was deleted by the seller

    let group = groups.find((g) => g.shop.id === item.shopId);
    if (!group) {
      group = { shop: shops.find((s) => s.id === item.shopId), items: [], subtotal: 0 };
      groups.push(group);
    }
    const lineTotal = product.price * item.qty;
    group.items.push({ ...item, product, lineTotal });
    group.subtotal += lineTotal;
  }

  for (const group of groups) {
    group.deliveryFee = group.shop.delivery.available ? group.shop.delivery.fee : 0;
    group.total = group.subtotal + group.deliveryFee;
  }
  return groups;
}


/* =============================================================
   6. Orders
   ============================================================= */

/**
 * Save an order for ONE shop.
 * Prices are re-read from the products (never trust prices sent by the page).
 * @param {Object} order { shopId, items: [{ productId, size, color, qty }], customer: { name, phone, city, address }, note }
 */
export async function createOrder({ shopId, items, customer, note = '' }) {
  await ready();
  const shop = read(KEYS.shops).find((s) => s.id === shopId);
  if (!shop) throw new Error('Boutique introuvable.');
  if (!items?.length) throw new Error('La commande est vide.');
  if (!customer?.name || !customer?.phone) throw new Error('Le nom et le téléphone sont obligatoires.');

  const products = read(KEYS.products);
  const orderItems = items.map((item) => {
    const product = products.find((p) => p.id === item.productId);
    if (!product) throw new Error('Un produit de votre panier n’existe plus.');
    return {
      productId: product.id,
      name: product.name,
      price: product.price,
      size: item.size || null,
      color: item.color || null,
      qty: item.qty,
    };
  });

  const subtotal = orderItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  const deliveryFee = shop.delivery.available ? shop.delivery.fee : 0;

  const order = {
    id: generateId('o'),
    shopId,
    customerId: localStorage.getItem(KEYS.session) || null,
    customer,
    items: orderItems,
    note,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  const orders = read(KEYS.orders);
  orders.push(order);
  write(KEYS.orders, orders);
  return order;
}

/**
 * Orders by id (used by the cart confirmation screen, so it survives a reload).
 * A real backend must only return orders that belong to the person asking.
 */
export async function getOrdersByIds(ids) {
  await ready();
  return read(KEYS.orders).filter((o) => ids.includes(o.id));
}

/** The customer opened WhatsApp to send this order to the shop */
export async function markOrderSent(orderId) {
  const orders = read(KEYS.orders);
  const order = orders.find((o) => o.id === orderId);
  if (!order) return null;
  order.sentAt = order.sentAt || new Date().toISOString();
  write(KEYS.orders, orders);
  return order;
}

/** Orders received by a shop, newest first (seller only) */
export async function getOrdersByShop(shopId) {
  await ready();
  assertShopOwner(shopId);
  return read(KEYS.orders)
    .filter((o) => o.shopId === shopId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateOrderStatus(orderId, status) {
  await ready();
  if (!CONFIG.ORDER_STATUSES[status]) throw new Error('Statut inconnu.');
  const orders = read(KEYS.orders);
  const order = orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Commande introuvable.');
  assertShopOwner(order.shopId);
  order.status = status;
  write(KEYS.orders, orders);
  return order;
}


/* =============================================================
   7. Saved customer details (checkout form, this device only)
   ============================================================= */

export async function getSavedCustomer() {
  return read(KEYS.customer, null);
}

export async function saveCustomer(customer) {
  write(KEYS.customer, customer);
}

export async function forgetCustomer() {
  localStorage.removeItem(KEYS.customer);
}


/* =============================================================
   8. Auth (FAKE: for the demo only)
   -------------------------------------------------------------
   Passwords are stored in plain text in the browser, which is
   NOT secure. A real backend hashes passwords and uses tokens
   or sessions. The session here is just the user id.
   ============================================================= */

/**
 * Create an account. Sellers automatically get an empty shop.
 * @param {Object} data { name, email, password, phone, city, role: 'customer' | 'seller', shopName, shopCategory }
 */
export async function register({ name, email, password, phone = '', city = '', role = 'customer', shopName = '', shopCategory = '' }) {
  await ready();
  const users = read(KEYS.users);
  const cleanEmail = email.trim().toLowerCase();
  if (users.some((u) => u.email === cleanEmail)) {
    throw new Error('Un compte existe déjà avec cet e-mail.');
  }

  const user = {
    id: generateId('u'),
    name: name.trim(),
    email: cleanEmail,
    password,
    phone,
    city,
    role,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  write(KEYS.users, users);

  if (role === 'seller') {
    const shops = read(KEYS.shops);
    shops.push({
      id: generateId('s'),
      ownerId: user.id,
      name: shopName.trim() || `Boutique de ${user.name}`,
      category: shopCategory || '',
      city,
      bio: '',
      logo: '',
      cover: '',
      whatsapp: phone,
      instagram: '',
      facebook: '',
      tiktok: '',
      delivery: { available: false, fee: 0, zones: '' },
      rating: 0,
      reviewsCount: 0,
      featured: false,
      createdAt: user.createdAt,
    });
    write(KEYS.shops, shops);
  }

  localStorage.setItem(KEYS.session, user.id); // log in right away
  return withoutPassword(user);
}

export async function login(email, password) {
  await ready();
  const user = read(KEYS.users).find((u) => u.email === email.trim().toLowerCase());
  if (!user || user.password !== password) {
    throw new Error('E-mail ou mot de passe incorrect.');
  }
  localStorage.setItem(KEYS.session, user.id);
  return withoutPassword(user);
}

export async function logout() {
  localStorage.removeItem(KEYS.session);
}

/** The logged-in user, or null */
export async function getCurrentUser() {
  await seedIfNeeded();
  const userId = localStorage.getItem(KEYS.session);
  if (!userId) return null;
  return withoutPassword(read(KEYS.users).find((u) => u.id === userId));
}


/* =============================================================
   9. Dev tools
   ============================================================= */

/** Delete everything (data, cart, session) and reload the seed files */
export async function resetData() {
  Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
  await seedIfNeeded();
}
