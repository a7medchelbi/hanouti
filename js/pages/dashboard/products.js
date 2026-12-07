/* =============================================================
   dashboard/products.js: "Produits" tab
   List of the shop's products, add / edit in a Bootstrap modal
   (with photo upload), delete after a confirmation modal.
   ============================================================= */

import { getProductsByShop, createProduct, updateProduct, deleteProduct } from '../../api.js';
import {
  emptyState, showToast, showFormErrors, clearErrorsOnInput, setButtonLoading,
} from '../../components.js';
import { escapeHtml, formatPrice, resizeImage } from '../../utils.js';

const MAX_PHOTOS = 4;
const PLACEHOLDER_IMG = 'assets/images/placeholder.svg';

/**
 * @param {Object} state shared dashboard state (shop, products…)
 * @param {Function} onChange called after a product is added, edited or deleted
 */
export function setupProducts(state, onChange) {
  const list = document.getElementById('products-list');
  const countEl = document.getElementById('products-count');
  const addBtn = document.getElementById('add-product-btn');

  // Bootstrap modals, controlled from JS
  const modalEl = document.getElementById('product-modal');
  const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
  const deleteModalEl = document.getElementById('delete-modal');
  const deleteModal = window.bootstrap.Modal.getOrCreateInstance(deleteModalEl);

  const form = document.getElementById('product-form');
  const saveBtn = document.getElementById('product-save-btn');
  const picker = document.getElementById('product-images');
  const fields = {
    name: document.getElementById('product-name'),
    description: document.getElementById('product-description'),
    price: document.getElementById('product-price'),
    oldPrice: document.getElementById('product-old-price'),
    stock: document.getElementById('product-stock'),
    category: document.getElementById('product-category'),
    sizes: document.getElementById('product-sizes'),
    colors: document.getElementById('product-colors'),
  };

  let editingId = null;  // null = adding a new product
  let images = [];       // photos of the product being edited (URLs or data URLs)
  let deletingId = null;
  let returnFocusTo = null; // where to put the focus back after a modal closes

  fields.category.innerHTML = state.categories
    .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');


  /* ---------- List ---------- */
  async function load() {
    list.innerHTML = '<div class="skeleton" style="height: 240px; border-radius: var(--radius-md)"></div>';
    state.products = await getProductsByShop(state.shop.id);
    render();
  }

  function render() {
    const count = state.products.length;
    countEl.textContent = `${count} produit${count > 1 ? 's' : ''}`;

    if (count === 0) {
      list.innerHTML = emptyState({
        icon: 'bi-box-seam',
        title: 'Aucun produit pour le moment',
        text: 'Ajoutez votre premier produit avec une photo, un prix et les tailles ou couleurs disponibles.',
      });
      return;
    }

    list.innerHTML = `<ul class="dash-products">${state.products.map(productRowHTML).join('')}</ul>`;
  }

  function productRowHTML(p) {
    const name = escapeHtml(p.name);
    let stock = `<span>Stock : ${p.stock}</span>`;
    if (p.stock === 0) stock = '<span class="badge-soft is-danger">Épuisé</span>';
    else if (p.stock <= 3) stock = `<span class="badge-soft is-warning">Stock : ${p.stock}</span>`;

    return `
      <li class="dash-product">
        <img src="${escapeHtml(p.images[0] || PLACEHOLDER_IMG)}" alt="" loading="lazy"
             onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
        <div class="dash-product__info">
          <a class="dash-product__name" href="product.html?id=${encodeURIComponent(p.id)}">${name}</a>
          <p class="dash-product__meta">
            <span class="fw-semibold text-body">${formatPrice(p.price)}</span>
            ${p.oldPrice ? `<s>${formatPrice(p.oldPrice)}</s>` : ''}
            ${stock}
          </p>
        </div>
        <div class="dash-product__actions">
          <button class="btn btn-ghost btn-icon" type="button" data-action="edit" data-id="${p.id}" aria-label="Modifier ${name}">
            <i class="bi bi-pencil" aria-hidden="true"></i>
          </button>
          <button class="btn btn-ghost btn-icon text-danger" type="button" data-action="delete" data-id="${p.id}" aria-label="Supprimer ${name}">
            <i class="bi bi-trash3" aria-hidden="true"></i>
          </button>
        </div>
      </li>`;
  }

  list.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;
    const product = state.products.find((p) => p.id === button.dataset.id);
    returnFocusTo = button;
    if (button.dataset.action === 'edit') openForm(product);
    if (button.dataset.action === 'delete') openDelete(product);
  });

  addBtn.addEventListener('click', () => {
    returnFocusTo = addBtn;
    openForm(null);
  });


  /* ---------- Add / edit modal ---------- */
  function openForm(product) {
    editingId = product?.id || null;
    document.getElementById('product-modal-title').textContent = product ? 'Modifier le produit' : 'Ajouter un produit';

    form.reset();
    form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    fields.name.value = product?.name || '';
    fields.description.value = product?.description || '';
    fields.price.value = product?.price ?? '';
    fields.oldPrice.value = product?.oldPrice ?? '';
    fields.stock.value = product?.stock ?? 1;
    fields.category.value = product?.category || state.shop.category || state.categories[0]?.id;
    fields.sizes.value = product?.variants.sizes.join(', ') || '';
    fields.colors.value = product?.variants.colors.join(', ') || '';
    images = [...(product?.images || [])];
    renderImages();

    modal.show();
  }

  // Focus the first field when the modal is open, and give it back when it closes
  modalEl.addEventListener('shown.bs.modal', () => fields.name.focus());
  modalEl.addEventListener('hidden.bs.modal', restoreFocus);
  deleteModalEl.addEventListener('hidden.bs.modal', restoreFocus);

  function restoreFocus() {
    const target = returnFocusTo && document.body.contains(returnFocusTo) ? returnFocusTo : addBtn;
    target.focus();
  }

  /** Photo thumbnails + "add" tile */
  function renderImages() {
    picker.innerHTML = images.map((src, i) => `
      <div class="image-picker__item">
        <img src="${escapeHtml(src)}" alt="Photo ${i + 1}">
        ${i === 0 ? '<span class="badge-soft">Principale</span>' : ''}
        <button class="image-picker__remove" type="button" data-remove="${i}" aria-label="Retirer la photo ${i + 1}">
          <i class="bi bi-x-lg" aria-hidden="true"></i>
        </button>
      </div>`).join('');

    if (images.length < MAX_PHOTOS) {
      picker.insertAdjacentHTML('beforeend', `
        <div>
          <input class="visually-hidden" type="file" id="photo-input" accept="image/*" multiple aria-labelledby="photos-label">
          <label class="image-picker__add" for="photo-input">
            <i class="bi bi-camera" aria-hidden="true"></i> Ajouter des photos
          </label>
        </div>`);
    }
  }

  picker.addEventListener('click', (e) => {
    const remove = e.target.closest('[data-remove]');
    if (!remove) return;
    images.splice(Number(remove.dataset.remove), 1);
    renderImages();
    (picker.querySelector('[data-remove]') || picker.querySelector('input'))?.focus();
  });

  // New photos chosen: shrink them, then show them
  picker.addEventListener('change', async (e) => {
    if (e.target.type !== 'file') return;
    const files = [...e.target.files].slice(0, MAX_PHOTOS - images.length);
    for (const file of files) {
      try {
        images.push(await resizeImage(file));
      } catch (error) {
        showToast(error.message, 'error');
      }
    }
    renderImages();
    picker.querySelector('input[type="file"]')?.focus();
  });

  clearErrorsOnInput(form);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const price = Number(fields.price.value);
    const oldPrice = fields.oldPrice.value === '' ? null : Number(fields.oldPrice.value);
    const stock = Number(fields.stock.value);

    const isValid = showFormErrors([
      [fields.name, fields.name.value.trim().length < 2],
      [fields.price, !(price > 0)],
      [fields.oldPrice, oldPrice !== null && !(oldPrice > price)],
      [fields.stock, fields.stock.value === '' || !Number.isInteger(stock) || stock < 0],
    ]);
    if (!isValid) return;

    const data = {
      name: fields.name.value.trim(),
      description: fields.description.value.trim(),
      price,
      oldPrice,
      stock,
      category: fields.category.value,
      images,
      variants: { sizes: splitList(fields.sizes.value), colors: splitList(fields.colors.value) },
    };

    setButtonLoading(saveBtn, true);
    try {
      if (editingId) {
        await updateProduct(editingId, data);
      } else {
        await createProduct(state.shop.id, data);
      }
      returnFocusTo = null;
      modal.hide();
      await load();
      showToast(editingId ? 'Produit modifié' : 'Produit ajouté');
      onChange();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setButtonLoading(saveBtn, false);
    }
  });


  /* ---------- Delete ---------- */
  function openDelete(product) {
    deletingId = product.id;
    document.getElementById('delete-modal-text').textContent =
      `« ${product.name} » ne sera plus visible dans votre boutique. Cette action est définitive.`;
    deleteModal.show();
  }

  document.getElementById('confirm-delete-btn').addEventListener('click', async () => {
    try {
      await deleteProduct(deletingId);
      returnFocusTo = null;
      deleteModal.hide();
      await load();
      showToast('Produit supprimé', 'info');
      onChange();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  return { load, openForm };
}

/** "S, M , L,," → ["S", "M", "L"] (no empty or duplicate values) */
function splitList(text) {
  return [...new Set(text.split(',').map((s) => s.trim()).filter(Boolean))];
}
