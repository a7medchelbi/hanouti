# Bootstrap and JavaScript used, phase by phase

For each phase: which Bootstrap features and which JavaScript techniques were used, where, and what they do.
Each feature is listed in the phase where it first appeared. Later phases reuse it without listing it again.

- Bootstrap version: **5.3.3** (CSS + JS bundle from the jsDelivr CDN). Icons: **Bootstrap Icons 1.11.3**.
- JavaScript: plain JavaScript (ES2022), **ES modules**, no framework, no build tool.

---

## Phase 1: Structure, design system, data layer

### Bootstrap

| Feature | Where | What it does |
| --- | --- | --- |
| CDN links (`bootstrap.min.css`, `bootstrap.bundle.min.js`) | `<head>` and end of `<body>` of every page | Loads Bootstrap without installing anything. The *bundle* includes Popper, which some components need. |
| **CSS variables `--bs-*`** | `css/main.css`, section 1 | Bootstrap 5.3 reads its colors, font and radius from variables. Pointing them at our tokens (`--bs-primary: var(--color-primary)`) restyles every component, so the site doesn't look like a default Bootstrap template. |
| Button variables `--bs-btn-*` | `css/main.css`, section 4 | Restyle `.btn-primary`, `.btn-outline-primary` and create new variants (`.btn-whatsapp`, `.btn-ghost`) without rewriting Bootstrap's CSS. |
| Grid: `.container`, `.row`, `.col-6 .col-md-4 .col-lg-3`, `.row-cols-3 .row-cols-md-6`, gutters `.g-3 .g-md-4` | All pages (cards, categories, footer) | Responsive columns: 2 products per row on phones, 3 on tablets, 4 on desktop. |
| Navbar: `.navbar-expand-lg`, `.navbar-toggler`, `.collapse`, `.navbar-nav`, `.nav-link` | `js/components.js` → `navbarHTML()` | Menu collapses behind a ☰ button on phones and spreads out on desktop. The toggle uses `data-bs-toggle="collapse"`, so no custom JS is needed. |
| Flex order: `.order-last`, `.order-lg-0`, `.order-lg-1` | Navbar | Search bar on its own row on phones, between the logo and the links on desktop, with the same HTML. |
| `.sticky-top` | Navbar | The navbar stays visible when scrolling. |
| Forms: `.form-control`, `.form-select`, `.form-label`, `.form-check`, `.is-invalid`, `.invalid-feedback` | Style guide (then every form) | Consistent inputs and the built-in way to show an error under a field. |
| Utilities: `.d-flex`, `.gap-2`, `.flex-wrap`, `.align-items-center`, `.mb-3`, `.text-muted`, `.small`, `.fw-semibold` | Everywhere | Small layout and text adjustments without writing new CSS. |
| `.visually-hidden` | Navbar, cards, rating | Text read by screen readers but invisible on screen (e.g. "Note : 4,8 sur 5"). |
| Bootstrap Icons `<i class="bi bi-…">` | Everywhere | Icons as a font (cart, search, star, truck, WhatsApp…). Always with `aria-hidden="true"` because they're decorative. |

### JavaScript

| Technique | Where | What it does |
| --- | --- | --- |
| **ES modules** (`import` / `export`, `<script type="module">`) | All JS files | Each file exports its functions and imports what it needs. No global variables, clear dependencies. Requires a local server (Live Server). |
| **`async` / `await` + Promises** | `js/api.js` and every page | Every data function returns a Promise, like a real server. Pages write `const shops = await getShops()`. |
| `fetch()` + `response.json()` | `api.js` → `loadJSON()` | Reads the seed files in `/data` on the first visit. |
| **`localStorage`** + `JSON.stringify` / `JSON.parse` | `api.js` → `read()` / `write()` | Stores shops, products, cart, orders and session in the browser. localStorage only stores text, so objects are converted to JSON. |
| `Promise.all([...])` | `api.js` (seeding), every page | Runs several requests at the same time instead of one after the other. |
| Template literals `` `...${value}...` `` | `components.js`, pages | Builds HTML strings with data inside. |
| **`escapeHtml()`** | `utils.js`, used in every template | Replaces `<`, `>`, `"`… so text typed by users can't inject HTML or scripts (XSS protection). |
| `Intl.NumberFormat`, `toLocaleDateString` | `utils.js` → `formatPrice()`, `formatDate()` | Formats prices as "45 DT" / "12,5 DT" and dates in French. |
| `String.normalize('NFD')` + regex | `utils.js` → `normalizeText()` | Removes accents so a search for "epice" finds "épicé". |
| Array methods `filter`, `map`, `find`, `some`, `reduce`, `sort`, `slice` | `api.js` | Filtering, sorting and totals on the data. |
| Destructuring, spread `...`, optional chaining `?.`, `??` | Everywhere | Short, safe code (e.g. `const { password, ...safeUser } = user` removes the password). |
| **`CustomEvent`** + `dispatchEvent` / `addEventListener` | `api.js` → `saveCart()`, `components.js` → `initLayout()` | When the cart changes, `api.js` fires a `cart:updated` event and the navbar badge updates itself. The two files don't need to know about each other. |
| Closures + `setTimeout` | `utils.js` → `debounce()` | Waits until the user stops typing before searching. |
| `try` / `catch` / `finally`, `throw new Error('message')` | `api.js`, pages | API errors carry a French message that pages show directly to the user. |
| `data-*` attributes + `element.dataset` | `components.js`, pages | Reads the current page (`<body data-page="home">`) and the ids attached to buttons. |
| `getComputedStyle()` | `pages/styleguide.js` | Reads the real value of each color variable to display it in the style guide. |

```js
// api.js: every function follows this pattern
export async function getShops({ category = '', city = '' } = {}) {
  await ready();                       // seed data + fake network delay
  let shops = read(KEYS.shops);        // from localStorage
  if (category) shops = shops.filter((s) => s.category === category);
  if (city) shops = shops.filter((s) => s.city === city);
  return shops;
}
// Later, with a real backend, only the body changes:
//   return (await fetch(`/api/shops?category=${category}&city=${city}`)).json();
```

---

## Phase 2: Public pages

### Bootstrap

| Feature | Where | What it does |
| --- | --- | --- |
| **Responsive offcanvas `.offcanvas-lg` + `.offcanvas-bottom`** | `shops.html` (filters) | One piece of HTML that is a panel sliding up from the bottom on phones and a normal sidebar on desktop (≥ 992px). Opened with `data-bs-toggle="offcanvas"`, closed with `data-bs-dismiss="offcanvas"`. |
| **`.btn-check`** (hidden radio + `<label class="chip">`) | Category filter, size/color choices | Real radio buttons (keyboard and screen-reader friendly) that look like chips. The `:checked` state is styled in `main.css`. |
| `.form-switch` | "Livraison disponible" filter | Checkbox shown as an on/off switch. |
| `.breadcrumb` | `product.html` | "Accueil / Shop / Product" path, restyled with `--bs-breadcrumb-*` variables. |
| `.badge .rounded-pill .text-bg-primary` | Phone "Filtres" button | Shows how many filters are active. |
| Responsive display `.d-none .d-lg-block`, `.d-lg-none` | Hero mosaic, filter footer | Shows or hides an element depending on screen size. |
| Gutters `.g-4 .gx-lg-5` | Hero | Bigger spacing on desktop only. (A plain `.g-5` overflowed on phones because the row's negative margins are wider than the container's padding.) |
| `.btn-close`, `.w-100`, `.ms-auto`, `.ms-lg-auto` | Filters, buttons | Close button, full-width button, push to the right. |

### JavaScript

| Technique | Where | What it does |
| --- | --- | --- |
| **`URLSearchParams` + `history.replaceState()`** | `pages/shops.js` | Reads the filters from the URL on load and writes them back after each change, without reloading. Filtered pages can be shared. |
| `getParam('id')` | `shop.js`, `product.js` | Reads the shop or product id from `?id=…`. |
| **Event delegation** (`e.target.closest(...)`) | `shops.js` (filter chips), `styleguide.js` | One listener on the parent handles clicks on all its children, including ones created later. |
| **Request counter** (`lastRequest`) | `shops.js` → `update()` | Ignores a slow old response if a newer search was started meanwhile. |
| Live search with `debounce` + `input` event | `shops.js` → `setupSearchBox()` | Results update while typing, 300 ms after the last key. |
| `element.innerHTML`, `insertAdjacentHTML`, `querySelectorAll().forEach` | All pages | Rendering lists of cards and filling `<select>` options. |
| ARIA updated from JS: `aria-pressed`, `aria-current`, `aria-busy`, `aria-live` | Tabs, gallery, results, counts | Screen readers know which tab is selected, which photo is shown, that results are loading, and they announce the new result count. |
| `form.elements`, `input:checked`, `CSS.escape()` | `shops.js`, `product.js` | Reads the chosen radio button; `CSS.escape` makes a value safe inside a CSS selector. |
| Form `submit` event + `preventDefault()` | `product.js` | "Ajouter au panier" is a real submit button (works with the Enter key), handled in JS. |
| `element.focus()` | `product.js` → `readChoice()` | Moves the cursor to a missing size or color. |
| `navigator.share()` / `navigator.clipboard.writeText()` | `components.js` → `sharePage()` | Native share sheet on phones, "link copied" on computers. |
| `window.open(url, '_blank', 'noopener')`, `encodeURIComponent()` | `product.js`, `utils.js` → `whatsappLink()` | Opens WhatsApp (`wa.me/…?text=…`) with the message safely encoded in the URL. |
| `<img onerror>` fallback | `components.js` | If an online image fails (no internet), a local placeholder appears. |
| `document.title` | Every page | The browser tab shows the shop or product name. |
| `Object.fromEntries()` | `home.js`, `shops.js` | Builds lookup tables (`id → shop`) to find a product's shop quickly. |

```js
// shops.js: filters are saved in the URL without reloading the page
const p = new URLSearchParams();
if (state.category) p.set('category', state.category);
if (state.city) p.set('city', state.city);
history.replaceState(null, '', `?${p}`);   // → shops.html?category=bijoux&city=Djerba
```

---

## Phase 3: Cart and WhatsApp ordering

### Bootstrap

| Feature | Where | What it does |
| --- | --- | --- |
| Validation classes `.is-invalid` + `.invalid-feedback` | Checkout form | Red border and error message under each wrong field, toggled from JS. |
| `.spinner-border .spinner-border-sm` | "Valider ma commande" button | Small loading spinner while orders are saved. |
| Grid `.col-lg-7 .col-xl-8` / `.col-lg-5 .col-xl-4` | `cart.html` | Cart and form side by side on desktop, stacked on phones. |
| `.form-check` (checkbox) | "Se souvenir de mes coordonnées" | Accessible checkbox with its label. |
| `[hidden]` rule from Bootstrap's Reboot | Address field, "Envoyée" badge, views | Bootstrap guarantees `hidden` hides an element even if our CSS sets a `display` value on it. |

### JavaScript

| Technique | Where | What it does |
| --- | --- | --- |
| **Event delegation on the cart** | `cart.js` → `setupCartEvents()` | One `click` listener and one `change` listener handle every +, −, remove button and quantity field, even after re-rendering. |
| **Keeping focus after re-render** | `cart.js` → `rerenderKeepingFocus()` | After the cart HTML is rebuilt, the focus returns to the same button, so keyboard users don't jump back to the top. |
| **Custom form validation** | `cart.js` → `validateForm()` | Checks each field, shows errors (`is-invalid`, `aria-invalid`) and focuses the first wrong one. `novalidate` on the form turns off the browser's default bubbles. |
| Regular expressions | `utils.js` → `normalizePhone()` | Cleans `+216 22 123 456`, `0021622123456`, `22123456` into `21622123456` and rejects anything that isn't 8 digits. |
| `for…of` with `await` inside | `cart.js` (checkout) | Creates the orders one shop after another. |
| `history.replaceState()` to `?orders=…` | `cart.js` | The confirmation screen gets its own URL, so a reload keeps it. |
| `getCartByShop()` (grouping with `find` + `push`) | `api.js` | Turns a flat cart list into one group per shop with subtotal, delivery fee and total. |
| Recalculating prices in `createOrder()` | `api.js` | The order uses product prices from the data, never prices sent by the page. A real backend must do the same. |
| Remember-me with localStorage | `api.js` → `saveCustomer()` / `getSavedCustomer()` | Pre-fills the form next time (or uses the logged-in account's details). |
| `<datalist>` filled from `CONFIG.CITIES` | `cart.html`, `cart.js` | City suggestions while still allowing any text. |
| Building a multi-line message | `utils.js` → `orderMessage()` | Text with order number, items, options, totals, name, phone, address and note. `\n` becomes a new line in WhatsApp. |
| Focus on a heading with `tabindex="-1"` | `cart.js` → `showConfirmation()` | Screen readers announce "Commande enregistrée" when the screen changes. |
| Loading state with `disabled` + `finally` | `cart.js` → `setLoading()` | Prevents double clicks (double orders) and always restores the button, even after an error. |

```js
// cart.js: one listener for all the cart buttons (event delegation)
groupsBox.addEventListener('click', async (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;                                   // click wasn't on a button
  const { action, id } = button.dataset;                 // e.g. "inc", "c-lq2x9k-4f1a"
  if (action === 'inc') await updateCartQty(id, findItem(id).qty + 1);
  if (action === 'remove') await removeFromCart(id);
  await rerenderKeepingFocus(action, id);
});
```

---

## Phase 4: Accounts and seller dashboard

### Bootstrap

| Feature | Where | What it does |
| --- | --- | --- |
| **Modal** (`.modal`, `.modal-dialog`, `.modal-header/body/footer`) | `dashboard.html`: product form and delete confirmation | A window on top of the page that keeps keyboard focus inside it and closes with Esc, the ✕ button or `data-bs-dismiss="modal"`. Opened from JS with `bootstrap.Modal.getOrCreateInstance(el).show()`. |
| Modal options: `.modal-lg`, `.modal-dialog-scrollable`, `.modal-fullscreen-sm-down`, `.modal-dialog-centered` | Product form, delete confirmation | Wide on desktop, **full screen on phones**, scrolls inside if the form is long. |
| Modal events `shown.bs.modal`, `hidden.bs.modal` | `dashboard/products.js` | Focus the first field when the modal is open, and give focus back to the button that opened it when it closes. |
| **Tabs**: `.nav.nav-underline` + `data-bs-toggle="tab"` + `.tab-content` / `.tab-pane.fade` | `dashboard.html` | Three tabs with the right ARIA roles (`tablist`, `tab`, `tabpanel`) and arrow-key navigation handled by Bootstrap. Restyled with `--bs-nav-underline-*` variables. |
| Tab JS: `bootstrap.Tab.getOrCreateInstance(btn).show()` + event `shown.bs.tab` | `dashboard.js` → `showTab()`, `setupTabs()` | Opens a tab from code (from the URL hash or the checklist) and saves the open tab in the URL. |
| **Input group** (`.input-group`, `.input-group-text`, `.has-validation`) | Password + eye button, "@" before social accounts | Joins a field with a button or a prefix. `.has-validation` keeps the rounded corners correct when an error is shown. |
| `.alert .alert-danger` with `role="alert"` | Login and register | Error message that screen readers read out immediately. Restyled with `--bs-alert-*` variables. |
| `.btn-check` on cards | Register: "Acheter / Vendre" | Same trick as the size chips: real radio buttons that look like big cards. |
| `.form-switch` | "Je livre mes commandes" | On/off switch that shows or hides the delivery fee and zones. |
| `.badge.rounded-pill.text-bg-primary` | "Commandes" tab | Number of new orders. |
| `<legend>` styling from Reboot (`float: left; width: 100%`) | Shop form sections | Keeps fieldset titles inside their box. Turning it off put them on the border, so we kept Bootstrap's default. |
| `.btn-link`, `.text-danger`, `.text-body`, `.text-end` | Checklist, delete buttons, prices | Small visual utilities. |

### JavaScript

| Technique | Where | What it does |
| --- | --- | --- |
| **Page guards** | `dashboard.js` → `init()` | Checks `getCurrentUser()`: logged out → `location.replace('login.html?next=dashboard.html')`; customer → explanatory message; seller → dashboard. |
| `location.replace()` vs `location.href` | Login, register, guards | `replace` doesn't add a history entry, so "Back" doesn't return to the login form after logging in. |
| **`safeNextPage()`** with a regular expression | `utils.js`, `login.js`, `register.js` | Only accepts `something.html` pages for `?next=` (protection against open redirects). |
| **Splitting a page into modules** | `js/pages/dashboard/*.js` | Each tab is a module exporting a `setup…(state, onChange)` function. They share one `state` object, and a callback refreshes the summary. |
| **Closures** | `setupOrders()`, `setupProducts()`… | Variables like `filter`, `editingId`, `images` live inside the setup function and are only visible to its inner functions: private state without classes. |
| Shared form helpers | `components.js` → `showFormErrors()` etc. | One way to validate every form: `[[input, hasError], …]` → red fields, `aria-invalid`, focus on the first error. Reused by 5 forms. |
| `<input type="file">` + `FileList` | Photo pickers | Reads the photos the seller chooses (`multiple` for products). The input is visually hidden and its `<label>` is styled as a button or a tile. |
| **Canvas resize**: `URL.createObjectURL`, `Image`, `<canvas>`, `drawImage`, `toDataURL('image/jpeg', 0.75)` | `utils.js` → `resizeImage()` | Shrinks a photo in the browser and turns it into text that fits in localStorage. Wrapped in a `Promise` so pages can `await` it. |
| `try` / `catch` around `localStorage.setItem` | `api.js` → `write()` | Turns the browser's "quota exceeded" error into a clear French message. |
| `new Set()` | `products.js` → `splitList()` | Removes duplicates: `"S, M, M,"` → `["S", "M"]`. |
| String cleaning with `replace()` + regex | `utils.js` → `cleanHandle()` | `https://www.instagram.com/darlella/` or `@darlella` → `darlella`. |
| `blur` and `input` events | Shop form | Clean the social accounts when leaving the field, update the presentation's character counter while typing. |
| `toLocaleString(…, { hourCycle: 'h23' })` | `orders.js` | Order dates as "5 déc., 19:20" (24-hour clock). |
| `tel:` links | Order cards | Tapping the customer's number calls them on a phone. |
| Destructuring an array from `Promise.all` | `dashboard.js` | `[state.shop, state.categories] = await Promise.all([...])` loads both at once. |

```js
// dashboard/products.js: a module with private state (closure) and a public API
export function setupProducts(state, onChange) {
  let editingId = null;                       // private: only the functions below see it
  const modal = window.bootstrap.Modal.getOrCreateInstance(document.getElementById('product-modal'));

  function openForm(product) {
    editingId = product?.id || null;          // null = new product
    /* …fill the fields… */
    modal.show();
  }

  async function load() {
    state.products = await getProductsByShop(state.shop.id);
    /* …render the list… */
  }

  return { load, openForm };                  // what dashboard.js is allowed to use
}
```

---

## Phase 5: Polish (responsive, accessibility, loading states, animations)

### Bootstrap

| Feature | Where | What it does |
| --- | --- | --- |
| `.d-lg-none` | Cart: sticky checkout bar | Shows the bar only below 992px. On desktop the form is already a sticky column next to the cart. |
| `.sticky-top` (from phase 1) + `position: sticky` in page CSS | Navbar, explore filters, product details, cart form, dashboard | Elements that stay in view while the page scrolls on large screens. |
| `.btn-check:focus-visible + .chip` | Size/color chips, filters | The real radio button is hidden, so the focus outline is drawn on the chip next to it. |

### CSS and JavaScript

| Technique | Where | What it does |
| --- | --- | --- |
| **Skip link** (`.skip-link`, `href="#main"`) | Every page | Hidden above the screen (`top: -100px`) and moved into view on `:focus`. Keyboard and screen-reader users skip the navbar. |
| **`:focus-visible`** | `main.css` | Outline only when the browser decides focus came from the keyboard, so mouse clicks don't leave rings. |
| **`@keyframes` + `animation`** | `check-pop`, `badge-bump`, `toast-in`, `hero-rise`, `mosaic-in` | Short CSS animations. JS only adds or removes a class (`is-added`, `is-bumping`). To replay the bump, the class is removed, `offsetWidth` is read to force a reflow, then it's added again. |
| `animation-delay` with `:nth-child()` | Home hero and mosaic | Staggers the items so they appear one after another. |
| **`@media (prefers-reduced-motion: reduce)`** | End of `main.css` | One rule that cuts every animation, transition and smooth scroll for users who asked for less motion. |
| `window.matchMedia('(prefers-reduced-motion: reduce)')` | `cart.js` → `setupCheckoutBar()` | Same preference read from JS, to choose `scrollIntoView({ behavior: 'smooth' })` or `'auto'`. |
| **`IntersectionObserver`** | `cart.js` → `setupCheckoutBar()` | Tells us when the form enters or leaves the screen and toggles `.is-hidden` on the bar, with no scroll listener. |
| `focus({ preventScroll: true })` | Checkout bar button | Puts the cursor in the first field without fighting the smooth scroll. |
| `visibility: hidden` together with `transform` | `.checkout-bar.is-hidden` | Slides the bar out and removes it from the Tab order. |
| `env(safe-area-inset-bottom)` | `.checkout-bar` | Space for the iPhone home indicator. |
| `aria-busy="true"` while loading | Pages with skeletons | Tells screen readers the area is being filled, and is removed when the content is shown. |

```js
// cart.js: the sticky bar follows the form's visibility, no scroll listener needed
const observer = new IntersectionObserver(([entry]) => {
  checkoutBar.classList.toggle('is-hidden', entry.isIntersecting); // form on screen → hide bar
});
observer.observe(checkoutCol);
```
