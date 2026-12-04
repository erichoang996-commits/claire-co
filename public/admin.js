const editor = document.getElementById('editor');
const status = document.getElementById('admin-status');
const heading = document.getElementById('editor-title');
const list = document.getElementById('admin-products');
const generate = document.getElementById('generate-model');
const preview = document.getElementById('model-preview');
const save = editor.querySelector('button[type="submit"]');
let editingId = null;
let modelImage = null;
let editRevision = 0;

function showModelPreview(image, model) {
  preview.hidden = !image || !model;
  if (preview.hidden) return;
  document.getElementById('garment-preview').src = image;
  document.getElementById('generated-preview').src = model;
}

function selectProduct(product) {
  editRevision += 1;
  editingId = product?.id ?? null;
  modelImage = product?.modelImage?.startsWith('/media/') ? product.modelImage : null;
  editor.elements.garment.value = '';
  showModelPreview(product?.image, product?.modelImage);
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
editor.elements.image.addEventListener('input', () => {
  editRevision += 1;
  modelImage = null;
  preview.hidden = true;
});
editor.elements.category.addEventListener('change', () => { editRevision += 1; });
editor.elements.garment.addEventListener('change', () => { editRevision += 1; });
generate.addEventListener('click', async () => {
  const file = editor.elements.garment.files[0];
  const password = editor.elements.password;
  if (!file || file.size > 10 * 1024 * 1024) {
    status.textContent = 'Chọn ảnh trang phục tối đa 10 MB.';
    return;
  }
  if (!password.reportValidity()) return;
  const revision = editRevision;
  generate.disabled = true;
  save.disabled = true;
  status.textContent = 'Đang tạo ảnh mặc thử…';
  try {
    const response = await fetch('/api/model-photo', {
      method: 'POST',
      headers: { 'X-Admin-Password': password.value, 'X-Product-Category': editor.elements.category.value },
      body: file
    });
    const result = await response.json();
    if (revision !== editRevision) {
      status.textContent = 'Thông tin đã thay đổi. Chọn tạo ảnh lại.';
      return;
    }
    if (!response.ok) {
      status.textContent = result.error;
      return;
    }
    editor.elements.image.value = result.image;
    modelImage = result.modelImage;
    showModelPreview(result.image, result.modelImage);
    status.textContent = 'Ảnh đã sẵn sàng để xem trước. Lưu sản phẩm để hiển thị trên cửa hàng.';
  } catch {
    status.textContent = 'Không thể kết nối với dịch vụ tạo ảnh.';
  } finally {
    generate.disabled = false;
    save.disabled = false;
  }
});
editor.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = new FormData(editor);
  const sizes = fields.getAll('sizes');
  if (!sizes.length) {
    status.textContent = 'Chọn ít nhất một kích cỡ.';
    return;
  }
  const id = editingId;
  save.disabled = true;
  generate.disabled = true;
  try {
    const response = await fetch(id ? '/api/products/' + id : '/api/products', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Password': fields.get('password') },
      body: JSON.stringify({
        vi: fields.get('vi'), en: fields.get('en'), category: fields.get('category'),
        price: Number(fields.get('price')), image: fields.get('image').trim(), modelImage, sizes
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
    save.disabled = false;
    generate.disabled = false;
  }
});
try {
  await loadProducts();
} catch {
  status.textContent = 'Không tải được danh sách sản phẩm.';
}
