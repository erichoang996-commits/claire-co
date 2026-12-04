import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateModelPhoto, readGarment } from './image-generation.mjs';

const data = process.env.CLAIRE_DATA_DIR || new URL('./.data/', import.meta.url);
const dataPath = (name) => join(data instanceof URL ? fileURLToPath(data) : data, name);
mkdirSync(data, { recursive: true, mode: 0o700 });
const passwordFile = dataPath('admin-password');
if (!process.env.CLAIRE_ADMIN_PASSWORD) {
  try {
    writeFileSync(passwordFile, randomBytes(24).toString('base64url') + '\n', { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}
const password = Buffer.from(process.env.CLAIRE_ADMIN_PASSWORD || readFileSync(passwordFile, 'utf8').trim());
const db = new DatabaseSync(dataPath('catalog.sqlite'));
db.exec(`CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, vi TEXT NOT NULL, en TEXT NOT NULL, category TEXT NOT NULL,
  price INTEGER NOT NULL, sizes TEXT NOT NULL, image TEXT NOT NULL
) STRICT`);
if (!db.prepare("SELECT name FROM pragma_table_info('products') WHERE name = 'model_image'").get()) {
  db.exec('ALTER TABLE products ADD COLUMN model_image TEXT');
}
const insert = db.prepare('INSERT INTO products (vi,en,category,price,sizes,image,model_image) VALUES (?,?,?,?,?,?,?)');
const catalog = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url), 'utf8'));
const modelPhotos = new Map(catalog.map(({ image, modelImage }) => [image, modelImage]));
if (!db.prepare('SELECT id FROM products LIMIT 1').get()) {
  for (const { vi, en, category, price, sizes, image } of catalog) {
    insert.run(vi, en, category, price, sizes.join(','), image, null);
  }
}
const select = db.prepare('SELECT * FROM products ORDER BY id');
const update = db.prepare('UPDATE products SET vi=?,en=?,category=?,price=?,sizes=?,image=?,model_image=? WHERE id=?');
const publicRoot = new URL('./public/', import.meta.url);
const files = new Map([
  ['/', 'index.html'], ['/admin', 'admin.html'], ['/styles.css', 'styles.css'],
  ['/store.js', 'store.js'], ['/admin.js', 'admin.js'], ['/information.js', 'information.js'],
  ['/about.html', 'about.html'], ['/legal.html', 'legal.html'], ['/privacy.html', 'privacy.html']
]);
const uploadPattern = /^\/media\/([a-f0-9-]{36}\.(?:jpg|png|webp))$/;
const categories = ['men', 'women', 'kids', 'sleepwear'];
const types = { '.jpg': 'image/jpeg', '.png': 'image/png', '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};
function authorized(req) {
  const candidate = Buffer.from(req.headers['x-admin-password'] || '');
  return candidate.length === password.length && timingSafeEqual(candidate, password);
}
async function readProduct(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (Buffer.byteLength(text) > 8192) throw new Error('Dữ liệu quá dài.');
  }
  const { vi, en, category, price, sizes, image = '', modelImage = null } = JSON.parse(text);
  const validImage = typeof image === 'string' && image.length <= 1500 &&
    (!image || /^\/images\/[\w-]+\.webp$/.test(image) || /^https:\/\/[^\s]+$/i.test(image) || uploadPattern.test(image));
  if (typeof vi !== 'string' || !vi.trim() || vi.length > 120 ||
      typeof en !== 'string' || !en.trim() || en.length > 120 ||
      !categories.includes(category) ||
      !Number.isSafeInteger(price) || price < 1 || price > 100000000 ||
      !Array.isArray(sizes) || !sizes.length || sizes.some(size => !['S','M','L'].includes(size)) ||
      !validImage || (modelImage !== null && (typeof modelImage !== 'string' || !uploadPattern.test(modelImage)))) throw new Error('Kiểm tra tên, danh mục, giá, kích cỡ và ảnh.');
  return [vi.trim(), en.trim(), category, price, ['S','M','L'].filter(size => sizes.includes(size)).join(','), image, modelImage];
}
createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' https:; base-uri 'none'; frame-ancestors 'none'");
  const path = new URL(req.url, 'http://localhost').pathname;
  if (req.method === 'GET' && path === '/api/products') {
    const products = select.all().map(({ model_image, ...product }) => ({
      ...product, sizes: product.sizes.split(','), modelImage: model_image || modelPhotos.get(product.image)
    }));
    return json(res, 200, products);
  }
  if (req.method === 'POST' && path === '/api/model-photo') {
    if (!authorized(req)) return json(res, 401, { error: 'Mật khẩu quản trị không đúng.' });
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return json(res, 503, { error: 'Máy chủ chưa được cấu hình dịch vụ tạo ảnh.' });
    const category = req.headers['x-product-category'];
    if (!categories.includes(category)) return json(res, 400, { error: 'Danh mục không hợp lệ.' });
    try {
      const garment = await readGarment(req);
      if (!garment) return json(res, 400, { error: 'Chọn ảnh JPG, PNG hoặc WebP, tối đa 10 MB.' });
      const model = await generateModelPhoto(garment, category, apiKey);
      const originalName = randomUUID() + '.' + garment.extension;
      const modelName = randomUUID() + '.webp';
      const media = dataPath('media');
      mkdirSync(media, { recursive: true, mode: 0o700 });
      writeFileSync(join(media, originalName), garment.bytes, { flag: 'wx', mode: 0o600 });
      writeFileSync(join(media, modelName), model, { flag: 'wx', mode: 0o600 });
      return json(res, 201, { image: '/media/' + originalName, modelImage: '/media/' + modelName });
    } catch {
      return json(res, 502, { error: 'Không thể tạo ảnh. Vui lòng thử lại sau.' });
    }
  }
  const upload = uploadPattern.exec(path)?.[1];
  if (req.method === 'GET' && upload) {
    try {
      const body = readFileSync(dataPath('media/' + upload));
      res.writeHead(200, { 'Content-Type': types[extname(upload)] });
      return res.end(body);
    } catch (error) {
      if (error.code !== 'ENOENT') return json(res, 500, { error: 'Lỗi máy chủ.' });
    }
  }
  const id = /^\/api\/products\/(\d+)$/.exec(path)?.[1];
  if ((req.method === 'POST' && path === '/api/products') || (req.method === 'PUT' && id)) {
    if (!authorized(req)) return json(res, 401, { error: 'Mật khẩu quản trị không đúng.' });
    try {
      const product = await readProduct(req);
      if (id && !update.run(...product, Number(id)).changes) return json(res, 404, { error: 'Không tìm thấy sản phẩm.' });
      if (!id) insert.run(...product);
      return json(res, id ? 200 : 201, { ok: true });
    } catch (error) {
      return json(res, 400, { error: error instanceof SyntaxError ? 'Dữ liệu không hợp lệ.' : error.message });
    }
  }
  const file = files.get(path) || (/^\/images\/[\w-]+\.(webp|svg)$/.test(path) ? 'images/' + basename(path) : null);
  if (req.method === 'GET' && file) {
    try {
      const body = readFileSync(new URL(file, publicRoot));
      res.writeHead(200, { 'Content-Type': types[extname(file)] });
      return res.end(body);
    } catch (error) {
      if (error.code !== 'ENOENT') return json(res, 500, { error: 'Lỗi máy chủ.' });
    }
  }
  json(res, 404, { error: 'Không tìm thấy trang.' });
}).listen(Number(process.env.PORT || 3000), process.env.HOST || '127.0.0.1', () => {
  console.log('CLAIRE & CO. ready on port ' + (process.env.PORT || 3000));
});
