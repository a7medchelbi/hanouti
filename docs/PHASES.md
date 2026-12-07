# Project summary, phase by phase

This file records what was built in each phase, the decisions behind it, and how it was tested.
For the Bootstrap and JavaScript features used in each phase, see [TECHNIQUES.md](TECHNIQUES.md).

| Phase | Content | Status |
| --- | --- | --- |
| 1 | Structure, design system, data layer, seed data | Done |
| 2 | Public pages: home, explore, shop, product | Done |
| 3 | Cart grouped by shop + WhatsApp ordering | Done |
| 4 | Login / register + seller dashboard | Done |
| 5 | Polish: responsive, accessibility, loading states, animations | Done |

---

## Phase 1: Structure, design system, data layer

**Goal:** lay the foundations, so every later page reuses the same design, the same components and the same data functions.

### What was built

| File | Role |
| --- | --- |
| `css/variables.css` | Every design decision as a CSS variable: colors, fonts, type scale, spacing, radius, shadows, motion. Editing this one file restyles the whole site (for when the Figma mockups are ready). |
| `css/main.css` | Points Bootstrap's own variables (`--bs-*`) at our tokens, then defines the shared components: buttons, forms, navbar, footer, chips, badges, product card, shop card, category tile, empty state, skeletons, toasts. |
| `js/config.js` | App settings: name (`[PROJECT_NAME]`), currency, locale, WhatsApp test number, localStorage key names, order statuses. |
| `js/api.js` | The **only** file that reads or writes data. Loads the JSON seed into localStorage on the first visit, then every function reads and writes localStorage. |
| `js/components.js` | Navbar and footer injected on every page, plus HTML builders for cards, empty states, skeletons and toasts. |
| `js/utils.js` | Small helpers: read the URL, escape HTML, format prices and dates, ignore accents in search, debounce, build WhatsApp links. |
| `data/*.json` | Seed data: 6 categories, 8 Tunisian shops, 40 products, 9 demo accounts, 4 sample orders. |
| `styleguide.html` | Dev-only page showing every color, font size and component, rendered with real data from `api.js`. |
| `assets/` | Favicon and a local placeholder image used when an online image fails to load. |

### Key decisions

- **One data door (`api.js`).** Pages never touch localStorage directly. To plug in a real backend later (Node/Express, Firebase), only the inside of `api.js` changes.
- **Every API function is `async`.** localStorage is instant, but a real server isn't. Pages already use `await`, so switching to `fetch()` later changes nothing for them. A small fake delay (`FAKE_DELAY_MS`) makes the loading states visible.
- **Seed versioning.** `DATA_VERSION` in `config.js`: increase it after editing `/data` and the browser reloads the fresh data.
- **Security habits even in a demo:** all user text goes through `escapeHtml()` (prevents XSS), passwords are never returned to pages, and sellers can only edit their own shop (`assertShopOwner`).
- **Visual direction (placeholder until Figma):** cool off-white background, "Sidi Bou Saïd blue" as the main color, saffron only for promotions and ratings, *Bricolage Grotesque* for headings and *Instrument Sans* for text. Corner radius grows with element size.
- **Fake WhatsApp numbers** (`2160000000X`): Tunisian numbers never start with 0, so a test can't message a real person.

### Tests
- Screenshots at 1366px and 390px wide: no horizontal scroll on phones.
- 19 automated API checks (filters, search, cart, orders, login, permissions, product create/edit/delete): all passed.

---

## Phase 2: Public pages

**Goal:** let a customer discover shops and products, mainly on a phone.

### What was built

| Page | Content |
| --- | --- |
| `index.html` | Hero (headline, big search, popular searches, photo mosaic of the newest products on desktop), a row of shop logos styled like Instagram stories, categories, featured shops, new products, a 3-step "Comment commander" section, and a seller call to action. |
| `shops.html` | Explore page with two tabs, **Boutiques** and **Produits**, sharing the same filters (category, city, delivery). Sort options, active filters as removable chips, result counts, empty state with "Effacer les filtres". Filters become a bottom sheet on phones and a sticky sidebar on desktop. |
| `shop.html?id=…` | Shop profile: cover, logo, category, city, rating, since when it's listed, bio, delivery info, WhatsApp contact, social links, share button, and its products with sorting. |
| `product.html?id=…` | Breadcrumb, gallery with thumbnails, price and discount, stock status, size and color choices, quantity, "Ajouter au panier", "Commander sur WhatsApp", share, delivery info, description, more products from the same shop. |

### Key decisions

- **Filters live in the URL** (`shops.html?category=bijoux&city=Djerba`). Links from the home page open pre-filtered, and a filtered page can be shared or bookmarked.
- **One search box:** on the explore page, the navbar search becomes a live filter instead of adding a second search field. A search opens the tab with more results ("makroudh" opens Produits, "Dar Lella" opens Boutiques).
- **Out-of-order responses:** if filters change quickly, only the most recent request is displayed (request counter in `shops.js`).
- **Variant validation:** you can't add to cart without choosing a size or color. A clear message appears and the focus moves to the missing choice. A single option is pre-selected.
- **Every page handles three extra states:** loading (skeletons), not found (wrong id) and error (data failed to load).
- `api.getProducts()` gained `city` and `delivery` filters, applied through the product's shop.

### Tests
- 28 automated interaction checks in Chrome (variant errors, quantity, add to cart and badge, gallery, filters ↔ URL, tabs, sort, live search, empty state, not-found pages): all passed.
- Screenshots on desktop and phone. Fixed along the way: 2 layouts overflowing on phones, the footer divider, the filter panel corners on desktop, and French quotes « » breaking across lines.

---

## Phase 3: Cart and WhatsApp ordering

**Goal:** let a customer order from several shops at once, knowing each shop delivers separately.

### What was built

| File | Content |
| --- | --- |
| `cart.html` + `js/pages/cart.js` + `css/pages/cart.css` | **Step 1:** cart grouped by shop (photo, options, unit price, quantity buttons, line total, remove), with subtotal, delivery fee or "Retrait à [ville]", and total per shop. Next to it, the customer form (name, WhatsApp number, city with suggestions, address, note, "remember me") and the grand total. **Step 2:** "Commande enregistrée" screen with one "Envoyer à [boutique]" WhatsApp button per shop. |
| `js/api.js` | New: `getOrdersByIds()`, `markOrderSent()`, `getSavedCustomer()` / `saveCustomer()` / `forgetCustomer()`. Cart quantities are now capped at the stock, and `createOrder()` checks that required fields are present. |
| `js/utils.js` | New: `orderRef()` (short order number like `#K34F1A`), `normalizePhone()` (accepts `22 123 456`, `+216…`, `00216…`), `formatPhone()`. The WhatsApp message now includes the order number. |
| `js/config.js` | New: list of Tunisian cities for the city field. |

### Key decisions

- **One WhatsApp button per shop.** Browsers block a page that opens several tabs at once, so each message needs its own click.
- **Orders are saved before WhatsApp opens.** Clicking "Valider ma commande" creates one order per shop (the seller will see it in the phase 4 dashboard) and empties the cart. WhatsApp is then just the way to notify the shop. Even if the customer never sends the message, the seller has their name and phone number.
- **Reload-safe confirmation:** the confirmation URL contains the order ids (`cart.html?orders=…`), so reloading the page keeps it, including which messages were already sent.
- **Prices are recalculated from the products** when the order is created (never trusted from the page). This is the same rule a real backend must follow.
- **Address only when needed:** if every shop in the cart is pickup-only, the address field is hidden.
- **Accessibility:** errors are linked to their fields (`aria-describedby`), focus moves to the first error, focus stays on the +/− button after the cart updates, and focus moves to the confirmation title so screen readers announce the new screen.

### Tests
- 32 automated checks of the whole flow (empty cart, totals per shop, stock limit, +/− and typed quantity, remove, form errors, invalid phone, order creation, WhatsApp link and message content, cart emptied, details remembered, seller receives the order, "sent" state after reload, pickup-only cart): all passed.
- Screenshots on desktop and phone: no horizontal scroll.

### Known limits (to handle later)
- The "Commander sur WhatsApp" button on the product page opens a direct chat and doesn't save an order (no customer form there).
- Stock isn't decreased when an order is placed. The seller confirms availability on WhatsApp.
- On phones, the form is below the cart. ~~A sticky "Total + Commander" bar could be added in phase 5.~~ Done in phase 5.

---

## Phase 4: Accounts and seller dashboard

**Goal:** let a seller open a shop and run it alone: catalog, shop page, orders.

### What was built

| File | Content |
| --- | --- |
| `login.html` + `js/pages/login.js` | E-mail + password, show/hide password, clear error message, buttons that fill in a demo account. Sellers land on their dashboard, customers on the home page (or the page in `?next=`). |
| `register.html` + `js/pages/register.js` | Choice between **Acheter** and **Vendre** (two cards). Sellers also give a shop name and category, and the phone and city become required. `?role=seller` pre-selects "Vendre" (used by every "Ouvrir ma boutique" link). A seller account automatically gets a shop. |
| `dashboard.html` + `js/pages/dashboard.js` | Seller space: header with logo and "Voir ma boutique", a checklist while the shop is incomplete, 3 key numbers (new orders, products, delivered sales), and 3 tabs. The open tab is kept in the URL (`#orders`, `#products`, `#shop`). |
| `js/pages/dashboard/orders.js` | **Commandes** tab: filter by status with counts, one card per order (customer, phone, address, note, items, total), status dropdown (Nouvelle → Confirmée → Livrée / Annulée), "Répondre" button that opens WhatsApp to the customer. |
| `js/pages/dashboard/products.js` | **Produits** tab: list with stock warnings, add/edit in a modal (up to 4 photos, name, description, price, promo price, stock, category, sizes, colors), delete after a confirmation modal. |
| `js/pages/dashboard/shop-settings.js` | **Ma boutique** tab: logo and cover upload, name, category, city, WhatsApp number, presentation (with a character counter), Instagram/Facebook/TikTok (a pasted link becomes the account name), delivery on/off with fee and zones. |
| `css/pages/auth.css`, `css/pages/dashboard.css` | Styles for these pages (forms, role cards, tabs, order cards, product list, photo picker, modals). |
| `js/components.js` | Shared form helpers: `setFieldError()`, `showFormErrors()`, `clearErrorsOnInput()`, `setupPasswordToggles()`, `setButtonLoading()`. The cart page now uses them too. |
| `js/utils.js` | `isValidEmail()`, `cleanHandle()`, `safeNextPage()`, `resizeImage()`. |

### Key decisions

- **Access rules (guards).** Logged out → sent to `login.html?next=dashboard.html`. Logged in as a customer → a message explains the space is for sellers, with a button to create a seller account. In `api.js`, every write checks that the shop belongs to the logged-in seller (`assertShopOwner`).
- **Protection against "open redirects":** `?next=` only accepts our own pages (`safeNextPage()`), so a link like `login.html?next=https://evil.com` can't send users to another site after logging in.
- **Photos without a server:** an uploaded photo is shrunk in the browser (max 900px for products, 320px for logos, 1400px for covers, JPEG) and stored as text (data URL) in localStorage. localStorage holds about 5 MB, so `api.js` shows a clear message if it's full. With a real backend, `resizeImage()` would still be useful before uploading.
- **The dashboard is split into modules** (entry file + one file per tab) that share one `state` object and call `refreshSummary()` after a change. Each file stays short and easy to explain.
- **Onboarding checklist** for new shops (presentation, logo, WhatsApp, first product). Each item opens the right tab and field, and the checklist disappears when everything is done.
- **Focus management:** the modal focuses the first field when it opens and gives focus back to the button that opened it when it closes. After a status change, focus returns to the same dropdown.
- **Fake auth reminder:** passwords are stored in plain text in localStorage, which is acceptable only for a demo. A real backend would hash them (bcrypt) or use Firebase Auth.

### Tests
- 52 automated checks (all passed): login errors and redirects, guards for visitors and customers, open-redirect protection, filtering orders and changing their status, product add/edit/delete with photo upload and resizing, validation of every form, shop settings saved with a cleaned phone number and social account, tab kept after reload, seller registration (errors, duplicate e-mail, checklist), and the cart still working after the refactor.
- Screenshots on desktop and phone. Fixed along the way: 12-hour times ("07:20 PM") replaced by 24-hour, dropdown arrows overlapping the text on every select, and section titles on the box border.

### Known limits
- No "forgot password" and no e-mail confirmation (both need a real server).
- A customer has no "my orders" page yet. Orders are linked to their account (`customerId`), so it can be added later.

---

## Phase 5: Polish (responsive, accessibility, loading states, animations)

**Goal:** make the existing pages comfortable on every screen and for every user (keyboard, screen reader, people who turn off animations), without adding new features.

### What was built

| File | Content |
| --- | --- |
| Every page (`*.html`) + `css/main.css` | **"Aller au contenu" skip link**: the first Tab stop on every page. It's hidden until focused and jumps past the navbar to `<main id="main">`. |
| `css/main.css` | **Visible keyboard focus** (`:focus-visible`, 2px outline in the primary color), also on the chips built with `.btn-check`. Mouse clicks don't show the outline. |
| `css/main.css`, `css/pages/home.css` | **Small animations**: the check icon pops in on "Ajouté" (`check-pop`), the cart badge bumps when an item is added (`badge-bump`), toasts slide in, and on the home page the hero text rises in (`hero-rise`) and the photo mosaic fades in (`mosaic-in`). |
| `css/main.css` | **Reduced motion**: if the user turned off animations in their system settings (`prefers-reduced-motion: reduce`), every animation, transition and smooth scroll is cut. |
| `cart.html`, `css/pages/cart.css`, `js/pages/cart.js` | **Sticky "Total + Commander" bar on phones** (the limit noted in phase 3). It's fixed at the bottom while the form is off screen and slides away when the form appears. The button scrolls to the form and puts the cursor in the first field. Not shown from 992px up, where the form is a sticky column beside the cart. |
| Loading states | The skeletons from phase 1 are used on every page that waits for data (home, explore, shop, product, cart confirmation, dashboard tabs). The area being filled has `aria-busy="true"` until the content arrives. |
| `data/users.json` | Fixed: the demo seller `vendeur1@demo.tn` had a blank password, so the README account couldn't log in. It's back to `demo1234`. |

### Key decisions

- **Animations stay short and functional** (under 1 s, mostly 350 to 450 ms). They confirm an action (added to cart) or draw attention once (home hero). Nothing loops except the loading shimmer.
- **Reduced motion is handled in one place:** one global rule at the end of `main.css` instead of a check in every file. In JS, only the cart's `scrollIntoView` reads `matchMedia('(prefers-reduced-motion: reduce)')`, because smooth scrolling from JS ignores CSS.
- **The sticky bar uses `IntersectionObserver`** rather than a `scroll` listener. The browser says when the form enters or leaves the screen, with no work on every scroll. When hidden, the bar also gets `visibility: hidden` so keyboard users can't Tab into an invisible button.
- **`env(safe-area-inset-bottom)`** keeps the bar above the iPhone home indicator.

### Tests
- **Automated audit** (temporary `__audit.html`, to be removed): 13 page states (visitor, customer with full and empty cart, seller on each dashboard tab), checked with **axe-core** at 390px and 1280px, and for horizontal scrolling at 320, 390, 768 and 1280px. Result: **0 accessibility violations, no horizontal scroll** on any page.
- **16 automated checks** in headless Chrome (all passed): skip link is the first Tab stop, becomes visible and jumps to the content; focus outline is shown; on phones the checkout bar appears with the right total, its button focuses the name field, and it hides when the form is visible; it's not shown on desktop; the hero animates by default and doesn't with reduced motion (no smooth scroll either); "Ajouter au panier" shows the check pop and the badge bump; the README seller account logs in; no JavaScript errors.
- Screenshots on phone (390px) of home, product, cart and dashboard, and desktop (1280px) of the cart: no layout problems.

### Known limits
- Some demo product photos don't match the product (e.g. "Jebba en lin brodée" shows a landscape). Replace them in `data/products.json` / `assets/images/` before a demo.
- The project name is still the `[PROJECT_NAME]` placeholder (see README).
