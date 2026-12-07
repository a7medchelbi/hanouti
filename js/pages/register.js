/* =============================================================
   register.js: register.html (?role=seller pre-selects "Vendre")
   Sellers get a shop automatically (see api.register) and are
   sent to their dashboard to complete it.
   ============================================================= */

import { register, getCategories } from '../api.js';
import {
  initLayout, setupPasswordToggles, showFormErrors, clearErrorsOnInput, setButtonLoading,
} from '../components.js';
import { escapeHtml, getParam, isValidEmail, normalizePhone, safeNextPage } from '../utils.js';
import { CONFIG } from '../config.js';

const form = document.getElementById('register-form');
const sellerFields = document.getElementById('seller-fields');
const errorBox = document.getElementById('form-error');
const submitBtn = document.getElementById('submit-btn');
const inputs = {
  shopName: document.getElementById('shop-name'),
  shopCategory: document.getElementById('shop-category'),
  name: document.getElementById('name'),
  email: document.getElementById('email'),
  phone: document.getElementById('phone'),
  city: document.getElementById('city'),
  password: document.getElementById('password'),
};

init();

async function init() {
  const user = await initLayout();
  if (user) {
    location.replace(user.role === 'seller' ? 'dashboard.html' : 'index.html');
    return;
  }

  // Fill the category list and the city suggestions
  const categories = await getCategories();
  inputs.shopCategory.insertAdjacentHTML('beforeend',
    categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join(''));
  document.getElementById('city-list').innerHTML =
    CONFIG.CITIES.map((city) => `<option value="${escapeHtml(city)}">`).join('');

  // ?role=seller (from "Ouvrir ma boutique" links)
  if (getParam('role') === 'seller') document.getElementById('role-seller').checked = true;
  updateRoleFields();

  form.addEventListener('change', (e) => {
    if (e.target.name === 'role') updateRoleFields();
  });
  setupPasswordToggles();
  clearErrorsOnInput(form);
  form.addEventListener('submit', onSubmit);
}

function isSeller() {
  return form.querySelector('input[name="role"]:checked').value === 'seller';
}

/** Sellers need a shop name, a category, a phone and a city */
function updateRoleFields() {
  const seller = isSeller();
  sellerFields.hidden = !seller;
  document.getElementById('phone-optional').hidden = seller;
  document.getElementById('city-optional').hidden = seller;
  document.getElementById('phone-help').textContent = seller
    ? 'Les commandes de vos clients arriveront sur ce numéro.'
    : 'Pour pré-remplir vos commandes.';
  submitBtn.textContent = seller ? 'Créer ma boutique' : 'Créer mon compte';
}

async function onSubmit(e) {
  e.preventDefault();
  errorBox.hidden = true;

  const seller = isSeller();
  const phoneText = inputs.phone.value.trim();
  const phone = normalizePhone(phoneText);

  const isValid = showFormErrors([
    [inputs.shopName, seller && inputs.shopName.value.trim().length < 2],
    [inputs.shopCategory, seller && !inputs.shopCategory.value],
    [inputs.name, inputs.name.value.trim().length < 2],
    [inputs.email, !isValidEmail(inputs.email.value)],
    // Phone: required for sellers, optional for customers (but must be valid if typed)
    [inputs.phone, (seller || phoneText) && !phone],
    [inputs.city, seller && inputs.city.value.trim().length < 2],
    [inputs.password, inputs.password.value.length < 8],
  ]);
  if (!isValid) return;

  setButtonLoading(submitBtn, true, 'Création du compte…');
  try {
    await register({
      role: seller ? 'seller' : 'customer',
      name: inputs.name.value,
      email: inputs.email.value,
      password: inputs.password.value,
      phone: phone || '',
      city: inputs.city.value.trim(),
      shopName: seller ? inputs.shopName.value : '',
      shopCategory: seller ? inputs.shopCategory.value : '',
    });
    location.replace(seller ? 'dashboard.html?welcome=1' : safeNextPage('index.html'));
  } catch (error) {
    errorBox.textContent = error.message; // e.g. "Un compte existe déjà avec cet e-mail."
    errorBox.hidden = false;
    inputs.email.focus();
    setButtonLoading(submitBtn, false);
  }
}
