const editor = document.getElementById('editor');
const status = document.getElementById('admin-status');
const heading = document.getElementById('editor-title');
const list = document.getElementById('admin-products');
let editingId = null;

function selectProduct(product) {
  editingId = product?.id ?? null;
  heading.textContent = product ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm';
  status.textContent = '';
  for (const field of ['vi', 'en', 'price', 'image']) editor.elements[field].value = product?.[field] ?? '';
  editor.elements.category.value = product?.category ?? 'men';
  for (const checkbox of editor.elements.sizes) checkbox.checked = product?.sizes.includes(checkbox.value) ?? true;
}
async function loadProducts() {
  const response = await fetch('/api/products');
  if (!response.ok) throw new Error();
  const products = await response.json();
  list.replaceChildren();
  for (const product of products) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'admin-product';
    button.textContent = product.vi + ' · ' + new Intl.NumberFormat('vi-VN', {
      style: 'currency', currency: 'VND'
    }).format(product.price);
    button.addEventListener('click', () => selectProduct(product));
    list.append(button);
  }
}
document.getElementById('new').addEventListener('click', () => selectProduct());
editor.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = new FormData(editor);
  const sizes = fields.getAll('sizes');
  if (!sizes.length) {
    status.textContent = 'Chọn ít nhất một kích cỡ.';
    return;
  }
  const id = editingId;
  const submit = editor.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const response = await fetch(id ? '/api/products/' + id : '/api/products', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Password': fields.get('password') },
      body: JSON.stringify({
        vi: fields.get('vi'), en: fields.get('en'), category: fields.get('category'),
        price: Number(fields.get('price')), image: fields.get('image').trim(), sizes
      })
    });
    const result = await response.json();
    if (!response.ok) {
      status.textContent = result.error;
      return;
    }
    if (id === null && editingId === null) selectProduct();
    status.textContent = 'Đã lưu sản phẩm.';
    try {
      await loadProducts();
    } catch {
      status.textContent = 'Đã lưu sản phẩm. Tải lại trang để cập nhật danh sách.';
    }
  } catch {
    status.textContent = 'Không kết nối được với máy chủ.';
  } finally {
    submit.disabled = false;
  }
});
try {
  await loadProducts();
} catch {
  status.textContent = 'Không tải được danh sách sản phẩm.';
}
