/* =============================================================
   config.js: app-wide settings in one place.
   ============================================================= */

export const CONFIG = {
  // Replace [PROJECT_NAME] everywhere (HTML titles + here) once the name is chosen
  APP_NAME: '[PROJECT_NAME]',
  APP_TAGLINE: 'Les petites boutiques de Tunisie, réunies au même endroit.',

  // Money & language
  LOCALE: 'fr-TN',
  CURRENCY: 'TND',

  // WhatsApp
  COUNTRY_CODE: '216',
  // The demo shops use fake numbers. To test real orders, put YOUR number here
  // (e.g. '21612345678'): every WhatsApp message will then be sent to it.
  TEST_WHATSAPP_NUMBER: '',

  // Bump this number after editing the files in /data:
  // the browser will then reload the fresh data into localStorage.
  DATA_VERSION: 1,

  // Fake network delay (ms) so loading states are visible, like with a real server.
  FAKE_DELAY_MS: 250,

  // Names of the localStorage entries (prefixed to avoid clashes with other sites on localhost)
  STORAGE_KEYS: {
    dataVersion: 'app.dataVersion',
    categories: 'app.categories',
    shops: 'app.shops',
    products: 'app.products',
    users: 'app.users',
    orders: 'app.orders',
    cart: 'app.cart',
    session: 'app.session',
    customer: 'app.customer', // checkout details remembered on this device
  },

  // Suggestions for the "Ville" field at checkout (the 24 governorates + Djerba)
  CITIES: [
    'Ariana', 'Béja', 'Ben Arous', 'Bizerte', 'Djerba', 'Gabès', 'Gafsa', 'Jendouba', 'Kairouan',
    'Kasserine', 'Kébili', 'Le Kef', 'Mahdia', 'La Manouba', 'Médenine', 'Monastir', 'Nabeul',
    'Sfax', 'Sidi Bouzid', 'Siliana', 'Sousse', 'Tataouine', 'Tozeur', 'Tunis', 'Zaghouan',
  ],

  // Order statuses: key stored in data → label shown in the UI
  ORDER_STATUSES: {
    new: { label: 'Nouvelle', tone: 'primary' },
    confirmed: { label: 'Confirmée', tone: 'warning' },
    delivered: { label: 'Livrée', tone: 'success' },
    cancelled: { label: 'Annulée', tone: 'danger' },
  },
};
