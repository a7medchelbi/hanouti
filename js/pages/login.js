/* =============================================================
   login.js: login.html
   Fake login (see api.js). After login: sellers go to their
   dashboard, customers to the home page (or to ?next=…).
   ============================================================= */

import { login } from '../api.js';
import {
  initLayout, setupPasswordToggles, showFormErrors, clearErrorsOnInput, setButtonLoading,
} from '../components.js';
import { isValidEmail, safeNextPage } from '../utils.js';

const form = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const errorBox = document.getElementById('form-error');
const submitBtn = document.getElementById('submit-btn');

init();

async function init() {
  const user = await initLayout();
  if (user) {
    goToNextPage(user); // already logged in: nothing to do here
    return;
  }

  setupPasswordToggles();
  clearErrorsOnInput(form);

  // Demo buttons fill the form
  document.querySelectorAll('[data-demo]').forEach((button) => {
    button.addEventListener('click', () => {
      emailInput.value = button.dataset.demo;
      passwordInput.value = 'demo1234';
      form.querySelector('[type="submit"]').focus();
    });
  });

  form.addEventListener('submit', onSubmit);
}

async function onSubmit(e) {
  e.preventDefault();
  errorBox.hidden = true;

  const isValid = showFormErrors([
    [emailInput, !isValidEmail(emailInput.value)],
    [passwordInput, passwordInput.value.length === 0],
  ]);
  if (!isValid) return;

  setButtonLoading(submitBtn, true, 'Connexion…');
  try {
    const user = await login(emailInput.value, passwordInput.value);
    goToNextPage(user);
  } catch (error) {
    errorBox.textContent = error.message; // "E-mail ou mot de passe incorrect."
    errorBox.hidden = false;
    passwordInput.select();
    setButtonLoading(submitBtn, false);
  }
}

function goToNextPage(user) {
  const fallback = user.role === 'seller' ? 'dashboard.html' : 'index.html';
  location.replace(safeNextPage(fallback)); // replace: "back" won't return to the login form
}
