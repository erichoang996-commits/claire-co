import { setTimeout as delay } from 'node:timers/promises';

const site = new URL(process.env.SITE_URL);
if (!site.pathname.endsWith('/')) site.pathname += '/';
const homepage = new URL(site);
homepage.searchParams.set('v', process.env.GITHUB_SHA);

async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(response.status + ' loading ' + url.pathname);
  return response;
}

async function verify() {
  const html = await (await get(homepage)).text();
  const catalogPath = html.match(/name="claire-static-catalog" content="([^"]+)"/)?.[1];
  if (catalogPath !== './' + process.env.EXPECTED_CATALOG) throw new Error('Public page has not received the new catalog');
  const scriptPath = html.match(/type="module" src="([^"]+)"/)?.[1];
  if (!scriptPath || !(await (await get(new URL(scriptPath, site))).text()).includes('addModelPhoto')) {
    throw new Error('Public page has not received the model photo script');
  }
  const products = await (await get(new URL(catalogPath, site))).json();
  const modelPhotos = products.filter(product => product.modelImage);
  if (!modelPhotos.length) throw new Error('The public catalog has no model photos');
  await Promise.all(modelPhotos.map(async ({ modelImage }) => {
    const response = await get(new URL(modelImage.replace(/^\//, ''), site));
    if (!response.headers.get('content-type')?.startsWith('image/')) throw new Error('Invalid model photo response');
    await response.arrayBuffer();
  }));
  console.log('Verified ' + modelPhotos.length + ' model photos: ' + homepage);
}

for (let attempt = 1; ; attempt += 1) {
  try {
    await verify();
    break;
  } catch (error) {
    if (attempt === 8) throw error;
    console.log(error.message);
    await delay(5000);
  }
}
