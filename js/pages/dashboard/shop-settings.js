/* =============================================================
   dashboard/shop-settings.js: "Ma boutique" tab
   Edit the shop: logo, cover, name, category, city, WhatsApp,
   presentation, social accounts, delivery.
   ============================================================= */

import { updateShop } from '../../api.js';
import { showToast, showFormErrors, clearErrorsOnInput, setButtonLoading } from '../../components.js';
import { escapeHtml, normalizePhone, formatPhone, cleanHandle, resizeImage } from '../../utils.js';
import { CONFIG } from '../../config.js';

const BIO_MAX = 300;

/**
 * @param {Object} state shared dashboard state (shop, categories…)
 * @param {Function} onSaved called after the shop is saved
 */
export function setupShopSettings(state, onSaved) {
  const form = document.getElementById('shop-form');
  const saveBtn = document.getElementById('shop-save-btn');
  const fields = {
    name: document.getElementById('shop-name'),
    category: document.getElementById('shop-category'),
    city: document.getElementById('shop-city'),
    whatsapp: document.getElementById('shop-whatsapp'),
    bio: document.getElementById('shop-bio'),
    instagram: document.getElementById('shop-instagram'),
    facebook: document.getElementById('shop-facebook'),
    tiktok: document.getElementById('shop-tiktok'),
    delivery: document.getElementById('shop-delivery'),
    fee: document.getElementById('shop-fee'),
    zones: document.getElementById('shop-zones'),
  };
  const bioCount = document.getElementById('shop-bio-count');

  // Images being edited (saved only when the form is submitted)
  const images = { logo: '', cover: '' };

  // Fill the lists
  fields.category.insertAdjacentHTML('beforeend', state.categories
    .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join(''));
  document.getElementById('city-list').innerHTML =
    CONFIG.CITIES.map((city) => `<option value="${escapeHtml(city)}">`).join('');

  fillForm(state.shop);


  /* ---------- Fill the form from the shop ---------- */
  function fillForm(shop) {
    fields.name.value = shop.name;
    fields.category.value = shop.category || '';
    fields.city.value = shop.city || '';
    fields.whatsapp.value = shop.whatsapp ? formatPhone(shop.whatsapp) : '';
    fields.bio.value = shop.bio || '';
    fields.instagram.value = shop.instagram || '';
    fields.facebook.value = shop.facebook || '';
    fields.tiktok.value = shop.tiktok || '';
    fields.delivery.checked = shop.delivery.available;
    fields.fee.value = shop.delivery.fee ?? 0;
    fields.zones.value = shop.delivery.zones || '';
    images.logo = shop.logo || '';
    images.cover = shop.cover || '';
    renderImage('logo');
    renderImage('cover');
    updateBioCount();
    updateDeliveryFields();
  }

  function renderImage(kind) {
    const box = document.getElementById(`${kind}-preview`);
    box.innerHTML = images[kind]
      ? `<img src="${escapeHtml(images[kind])}" alt="${kind === 'logo' ? 'Logo actuel' : 'Couverture actuelle'}">`
      : '';
    form.querySelector(`[data-remove-image="${kind}"]`).hidden = !images[kind];
  }


  /* ---------- Live helpers ---------- */
  function updateBioCount() {
    bioCount.textContent = `${fields.bio.value.length} / ${BIO_MAX}`;
  }
  fields.bio.addEventListener('input', updateBioCount);

  /** Fee and zones only make sense if the shop delivers */
  function updateDeliveryFields() {
    document.getElementById('delivery-fields').hidden = !fields.delivery.checked;
    document.getElementById('pickup-help').hidden = fields.delivery.checked;
  }
  fields.delivery.addEventListener('change', updateDeliveryFields);

  // Pasted links become handles as soon as the user leaves the field
  [fields.instagram, fields.facebook, fields.tiktok].forEach((input) => {
    input.addEventListener('blur', () => { input.value = cleanHandle(input.value); });
  });

  // Logo (small square) and cover (wide) uploads
  for (const [kind, maxSize] of [['logo', 320], ['cover', 1400]]) {
    document.getElementById(`${kind}-input`).addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        images[kind] = await resizeImage(file, maxSize);
        renderImage(kind);
      } catch (error) {
        showToast(error.message, 'error');
      }
      e.target.value = ''; // allows choosing the same file again
    });
  }

  form.querySelectorAll('[data-remove-image]').forEach((button) => {
    button.addEventListener('click', () => {
      const kind = button.dataset.removeImage;
      images[kind] = '';
      renderImage(kind);
      document.getElementById(`${kind}-input`).focus();
    });
  });

  clearErrorsOnInput(form);


  /* ---------- Save ---------- */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const whatsapp = normalizePhone(fields.whatsapp.value);
    const fee = Number(fields.fee.value);

    const isValid = showFormErrors([
      [fields.name, fields.name.value.trim().length < 2],
      [fields.category, !fields.category.value],
      [fields.city, fields.city.value.trim().length < 2],
      [fields.whatsapp, !whatsapp],
      [fields.fee, fields.delivery.checked && (fields.fee.value === '' || fee < 0)],
    ]);
    if (!isValid) return;

    const changes = {
      name: fields.name.value.trim(),
      category: fields.category.value,
      city: fields.city.value.trim(),
      whatsapp,
      bio: fields.bio.value.trim(),
      instagram: cleanHandle(fields.instagram.value),
      facebook: cleanHandle(fields.facebook.value),
      tiktok: cleanHandle(fields.tiktok.value),
      logo: images.logo,
      cover: images.cover,
      delivery: {
        available: fields.delivery.checked,
        fee: fields.delivery.checked ? fee : 0,
        zones: fields.delivery.checked ? fields.zones.value.trim() : '',
      },
    };

    setButtonLoading(saveBtn, true);
    try {
      state.shop = await updateShop(state.shop.id, changes);
      fillForm(state.shop); // shows the cleaned values (handles, phone format)
      showToast('Boutique enregistrée');
      onSaved();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setButtonLoading(saveBtn, false);
    }
  });
}
