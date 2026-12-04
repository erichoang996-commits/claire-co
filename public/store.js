const copy = {
  vi: {
    announcement: 'THỜI TRANG ĐƯỜNG PHỐ & ĐỒ NGỦ', all: 'Tất cả', men: 'Nam', women: 'Nữ', kids: 'Trẻ em', sleepwear: 'Đồ ngủ',
    bagTitle: 'Giỏ hàng', heroTitle: 'Từ phố\nvề nhà.', explore: 'Khám phá bộ sưu tập ↗',
    heroTag: 'NỮ / NAM / TRẺ EM / ĐỒ NGỦ', shopByCategory: 'Mua theo danh mục',
    collection: 'Bộ sưu tập', admin: 'Quản trị', about: 'Về CLAIRE & CO.', legal: 'Thông tin pháp lý', privacy: 'Chính sách quyền riêng tư', add: 'Thêm vào giỏ', size: 'Kích cỡ VN',
    empty: 'Giỏ hàng đang trống.', remove: 'Xóa', total: 'Tạm tính', quick: 'Xem nhanh', garmentView: 'Xem ảnh trang phục', suggestion: 'Có thể bạn sẽ thích', continueShopping: 'Tiếp tục xem sản phẩm', increase: 'Tăng số lượng', decrease: 'Giảm số lượng',
    unavailable: 'Chưa có sản phẩm trong danh mục này.', error: 'Không tải được sản phẩm. Vui lòng thử lại.', close: 'Đóng'
  },
  en: {
    announcement: 'STREETWEAR & SLEEPWEAR', all: 'All', men: 'Men', women: 'Women', kids: 'Kids', sleepwear: 'Sleepwear',
    bagTitle: 'Shopping bag', heroTitle: 'From street\nto home.', explore: 'Explore the collection ↗',
    heroTag: 'WOMEN / MEN / KIDS / SLEEPWEAR', shopByCategory: 'Shop by category',
    collection: 'The collection', admin: 'Admin', about: 'About CLAIRE & CO.', legal: 'Legal', privacy: 'Privacy Policy', add: 'Add to bag', size: 'VN size',
    empty: 'Your shopping bag is empty.', remove: 'Remove', total: 'Subtotal', quick: 'Quick view', garmentView: 'Show garment photo', suggestion: 'You may also like', continueShopping: 'Continue browsing', increase: 'Increase quantity', decrease: 'Decrease quantity',
    unavailable: 'No products in this collection yet.', error: 'Products could not be loaded. Please try again.', close: 'Close'
  }
};
const get = id => document.getElementById(id);
const languageButtons = document.querySelectorAll('[data-language]');
let language = localStorage.getItem('claire-language') === 'en' ? 'en' : 'vi';
let bag = [];
try {
  const saved = JSON.parse(localStorage.getItem('claire-bag') || '[]');
  if (Array.isArray(saved)) bag = saved;
} catch {
  localStorage.removeItem('claire-bag');
}
let category = 'all';
let products = [];
let loadFailed = false;
let selectedProduct;
const quickDialog = get('quick-dialog');
const bagDialog = get('bag-dialog');
const labels = () => copy[language];
const money = price => new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'en-VN', {
  style: 'currency', currency: 'VND'
}).format(price);
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function imageSource(source) {
  return source.startsWith('/images/') ? '.' + source : source;
}

function productPhoto(product, className, describe = false) {
  const photo = element('div', '', className);
  if (product.image) {
    const image = element('img');
    image.src = imageSource(product.image);
    image.alt = describe ? product[language] : '';
    image.loading = 'lazy';
    photo.append(image);
  }
  return photo;
}

function productDetails(product, heading, className) {
  const detail = element('div', '', className);
  detail.append(element(heading, product[language]), element('p', money(product.price)));
  return detail;
}

function quickButton(product, className) {
  const button = element('button', labels().quick, className);
  button.type = 'button';
  button.setAttribute('aria-label', labels().quick + ' — ' + product[language]);
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', () => openQuickView(product));
  return button;
}

function addModelPhoto(photo, product) {
  if (!product.image || !product.modelImage) return;
  const model = element('img', '', 'model-photo');
  model.alt = '';
  model.loading = 'lazy';
  model.decoding = 'async';

  const toggle = element('button', '', 'image-switch');
  toggle.type = 'button';
  toggle.setAttribute('aria-label', labels().garmentView + ' — ' + product[language]);
  toggle.setAttribute('aria-pressed', 'false');
  toggle.prepend(get('image-switch-icon').content.cloneNode(true));
  toggle.hidden = true;
  toggle.addEventListener('click', () => {
    const showGarment = photo.dataset.imageView !== 'garment';
    photo.dataset.imageView = showGarment ? 'garment' : 'model';
    toggle.setAttribute('aria-pressed', String(showGarment));
  });
  model.addEventListener('load', () => {
    model.classList.add('is-loaded');
    toggle.hidden = false;
  }, { once: true });
  model.src = imageSource(product.modelImage);
  photo.append(model, toggle);
}

function renderProducts() {
  const grid = get('products');
  grid.replaceChildren();
  const shown = products.filter(product => category === 'all' || category === product.category);
  if (!shown.length) grid.append(element('p', loadFailed ? labels().error : labels().unavailable));
  for (const product of shown) {
    const card = element('article', '', 'product');
    const photo = productPhoto(product, 'product-photo');
    addModelPhoto(photo, product);
    photo.append(quickButton(product, 'quick-trigger'));
    card.append(photo, productDetails(product, 'h3', 'product-detail'));
    grid.append(card);
  }
}

function openQuickView(product) {
  selectedProduct = product;
  get('quick-product').replaceChildren(
    productPhoto(product, 'quick-photo', true),
    productDetails(product, 'h3', 'quick-detail')
  );
  const options = get('size-options');
  options.replaceChildren();
  for (const size of product.sizes) {
    const label = element('label');
    const input = element('input');
    input.type = 'radio';
    input.name = 'size';
    input.value = size;
    input.required = true;
    label.append(input, element('span', size));
    options.append(label);
  }
  if (bagDialog.open) bagDialog.close();
  quickDialog.showModal();
}

function renderBag() {
  const panel = get('bag-items');
  panel.replaceChildren();
  const valid = bag.flatMap(item => {
    const product = item && products.find(candidate => candidate.id === item.id && candidate.sizes.includes(item.size));
    return product && Number.isSafeInteger(item.quantity) && item.quantity > 0 ? [{ item, product }] : [];
  });
  get('count').textContent = valid.reduce((sum, { item }) => sum + item.quantity, 0);
  get('bag-total').hidden = !valid.length;
  get('subtotal').textContent = money(valid.reduce((sum, { product, item }) => sum + product.price * item.quantity, 0));
  if (!valid.length) panel.append(element('p', labels().empty, 'bag-empty'));
  for (const { item, product } of valid) {
    const row = element('article', '', 'bag-row');
    const detail = productDetails(product, 'h3', 'bag-item-detail');
    detail.append(element('p', labels().size + ' ' + item.size));
    const controls = element('div', '', 'bag-controls');
    const quantity = element('div', '', 'quantity');
    const quantityButtons = [[-1, '−', labels().decrease], [1, '+', labels().increase]];
    for (const [change, symbol, name] of quantityButtons) {
      const button = element('button', symbol);
      button.type = 'button';
      button.setAttribute('aria-label', name + ' — ' + product[language] + ', ' + item.size);
      button.dataset.quantity = String(change);
      button.disabled = change < 0 && item.quantity <= 1;
      button.addEventListener('click', () => {
        const index = Array.from(panel.children).indexOf(row);
        item.quantity += change;
        saveBag();
        const updatedRow = panel.children[index];
        const updatedButton = updatedRow.querySelector('[data-quantity="' + change + '"]');
        (updatedButton.disabled ? updatedRow.querySelector('[data-quantity="1"]') : updatedButton).focus();
      });
      quantity.append(button);
      if (change < 0) quantity.append(element('span', String(item.quantity)));
    }
    const remove = element('button', labels().remove, 'remove-item');
    remove.type = 'button';
    remove.addEventListener('click', () => {
      bag = bag.filter(entry => entry !== item);
      saveBag();
      (panel.querySelector('button:not([disabled])') || bagDialog.querySelector('button')).focus();
    });
    controls.append(quantity, remove);
    detail.append(controls);
    row.append(productPhoto(product, 'bag-thumbnail'), detail);
    panel.append(row);
  }
  const lastProduct = valid.at(-1)?.product;
  const alternatives = products.filter(product => !valid.some(entry => entry.product.id === product.id));
  const suggestion = lastProduct && (alternatives.find(product => product.category === lastProduct.category) || alternatives[0]);
  get('bag-suggestion').hidden = !suggestion;
  if (suggestion) {
    const detail = productDetails(suggestion, 'h4', 'bag-item-detail');
    detail.append(quickButton(suggestion, 'suggestion-trigger'));
    get('suggested-product').replaceChildren(productPhoto(suggestion, 'bag-thumbnail'), detail);
  } else {
    get('suggested-product').replaceChildren();
  }
}

function saveBag() {
  localStorage.setItem('claire-bag', JSON.stringify(bag));
  renderBag();
}

get('quick-form').addEventListener('submit', event => {
  event.preventDefault();
  const size = new FormData(event.currentTarget).get('size');
  if (!selectedProduct?.sizes.includes(size)) return;
  const existing = bag.find(item => item?.id === selectedProduct.id && item.size === size &&
    Number.isSafeInteger(item.quantity) && item.quantity > 0);
  if (existing) existing.quantity += 1;
  else bag.push({ id: selectedProduct.id, size, quantity: 1 });
  saveBag();
  quickDialog.close();
  bagDialog.showModal();
});

for (const dialog of [quickDialog, bagDialog]) {
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}

function render() {
  document.documentElement.lang = language;
  get('footer-links').setAttribute('aria-label', language === 'vi' ? 'Thông tin' : 'Information');
  for (const node of document.querySelectorAll('[data-copy]')) {
    const value = labels()[node.dataset.copy];
    if (value) node.textContent = value;
  }
  for (const button of languageButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  }
  for (const button of get('filters').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === category));
  }
  renderProducts();
  renderBag();
}
document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
  category = button.dataset.filter;
  render();
}));
for (const button of languageButtons) {
  button.addEventListener('click', () => {
    if (button.dataset.language === language) return;
    language = button.dataset.language;
    localStorage.setItem('claire-language', language);
    render();
  });
}
get('bag').addEventListener('click', () => bagDialog.showModal());
try {
  const staticCatalog = document.querySelector('meta[name="claire-static-catalog"]');
  const catalogUrl = staticCatalog?.content === 'true' ? './catalog.json' : staticCatalog?.content;
  const response = await fetch(catalogUrl || './api/products');
  if (!response.ok) throw new Error();
  products = await response.json();
} catch {
  loadFailed = true;
}
render();
