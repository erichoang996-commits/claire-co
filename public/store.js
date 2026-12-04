const copy = {
  vi: {
    announcement: 'THỜI TRANG ĐƯỜNG PHỐ & ĐỒ NGỦ', all: 'Tất cả', men: 'Nam', women: 'Nữ', kids: 'Trẻ em', sleepwear: 'Đồ ngủ',
    bagTitle: 'Giỏ hàng', heroTitle: 'Từ phố\nvề nhà.', explore: 'Khám phá bộ sưu tập ↗',
    heroTag: 'NỮ / NAM / TRẺ EM / ĐỒ NGỦ', shopByCategory: 'Mua theo danh mục',
    collection: 'Bộ sưu tập', admin: 'Quản trị', about: 'Về CLAIRE & CO.', legal: 'Thông tin pháp lý', privacy: 'Chính sách quyền riêng tư', add: 'Thêm vào giỏ', size: 'Kích cỡ VN',
    empty: 'Giỏ hàng đang trống.', remove: 'Xóa', total: 'Tạm tính', added: 'Đã thêm vào giỏ.',
    unavailable: 'Chưa có sản phẩm trong danh mục này.', error: 'Không tải được sản phẩm. Vui lòng thử lại.', close: 'Đóng'
  },
  en: {
    announcement: 'STREETWEAR & SLEEPWEAR', all: 'All', men: 'Men', women: 'Women', kids: 'Kids', sleepwear: 'Sleepwear',
    bagTitle: 'Shopping bag', heroTitle: 'From street\nto home.', explore: 'Explore the collection ↗',
    heroTag: 'WOMEN / MEN / KIDS / SLEEPWEAR', shopByCategory: 'Shop by category',
    collection: 'The collection', admin: 'Admin', about: 'About CLAIRE & CO.', legal: 'Legal', privacy: 'Privacy Policy', add: 'Add to bag', size: 'VN size',
    empty: 'Your shopping bag is empty.', remove: 'Remove', total: 'Subtotal', added: 'Added to your bag.',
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
let toastTimer;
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

function renderProducts() {
  const grid = get('products');
  grid.replaceChildren();
  const shown = products.filter(product => category === 'all' || category === product.category);
  if (!shown.length) grid.append(element('p', loadFailed ? labels().error : labels().unavailable));
  for (const product of shown) {
    const card = element('article', '', 'product');
    const photo = element('div', '', 'product-photo');
    if (product.image) {
      const image = element('img');
      image.src = product.image.startsWith('/images/') ? '.' + product.image : product.image;
      image.alt = product[language];
      image.loading = 'lazy';
      photo.append(image);
    }
    const detail = element('div', '', 'product-detail');
    detail.append(element('h3', product[language]), element('p', money(product.price)));
    const form = element('form', '', 'buy');
    const size = element('select');
    size.setAttribute('aria-label', labels().size + ' — ' + product[language]);
    for (const value of product.sizes) size.add(new Option(value, value));
    const add = element('button', labels().add, 'icon-action');
    add.prepend(get('add-icon').content.cloneNode(true));
    form.append(size, add);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const existing = bag.find(item => item.id === product.id && item.size === size.value);
      if (existing) existing.quantity += 1;
      else bag.push({ id: product.id, size: size.value, quantity: 1 });
      saveBag();
      clearTimeout(toastTimer);
      get('toast').textContent = labels().added;
      get('toast').hidden = false;
      toastTimer = setTimeout(() => { get('toast').hidden = true; }, 2500);
    });
    card.append(photo, detail, form);
    grid.append(card);
  }
}
function renderBag() {
  const panel = get('bag-items');
  panel.replaceChildren();
  const valid = bag.flatMap(item => {
    const product = item && products.find(candidate => candidate.id === item.id && candidate.sizes.includes(item.size));
    return product && Number.isSafeInteger(item.quantity) && item.quantity > 0 ? [{ item, product }] : [];
  });
  get('count').textContent = valid.reduce((sum, { item }) => sum + item.quantity, 0);
  if (!valid.length) {
    panel.append(element('p', labels().empty));
    return;
  }
  for (const { item, product } of valid) {
    const row = element('div', '', 'bag-row');
    const remove = element('button', labels().remove, 'icon-action');
    remove.prepend(get('remove-icon').content.cloneNode(true));
    remove.addEventListener('click', () => {
      bag = bag.filter(entry => entry !== item);
      saveBag();
    });
    row.append(element('p', product[language] + ' · ' + item.size + ' × ' + item.quantity),
      element('span', money(product.price * item.quantity)), remove);
    panel.append(row);
  }
  panel.append(element('strong', labels().total + ' · ' +
    money(valid.reduce((sum, { product, item }) => sum + product.price * item.quantity, 0))));
}
function saveBag() {
  localStorage.setItem('claire-bag', JSON.stringify(bag));
  renderBag();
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
  get('bag-dialog').querySelector('button').setAttribute('aria-label', labels().close);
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
get('bag').addEventListener('click', () => get('bag-dialog').showModal());
try {
  const staticCatalog = document.querySelector('meta[name="claire-static-catalog"]');
  const response = await fetch(staticCatalog ? './catalog.json' : './api/products');
  if (!response.ok) throw new Error();
  products = await response.json();
} catch {
  loadFailed = true;
}
render();
