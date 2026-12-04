const maxUploadBytes = 10 * 1024 * 1024;
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function imageExtension(image) {
  if (image.subarray(0, 8).equals(pngSignature)) return 'png';
  if (image.length >= 3 && image[0] === 255 && image[1] === 216 && image[2] === 255) return 'jpg';
  if (image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

export async function readGarment(req) {
  if (Number(req.headers['content-length']) > maxUploadBytes) return null;
  let length = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > maxUploadBytes) {
      req.resume();
      return null;
    }
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks, length);
  const extension = imageExtension(bytes);
  return extension ? { bytes, extension } : null;
}

export async function generateModelPhoto(garment, category, apiKey) {
  const subjects = {
    women: 'an adult Vietnamese female fashion model',
    men: 'an adult Vietnamese male fashion model',
    kids: 'a fully clothed Vietnamese child model in an age-appropriate catalog pose',
    sleepwear: 'an adult Vietnamese fashion model in a neutral catalog pose'
  };
  const request = new FormData();
  request.set('model', 'gpt-image-1.5');
  const type = 'image/' + (garment.extension === 'jpg' ? 'jpeg' : garment.extension);
  request.set('image', new Blob([garment.bytes], { type }), 'garment.' + garment.extension);
  request.set('prompt', 'Create a realistic studio clothing catalog photo of ' + subjects[category] +
    ' wearing the exact garment in the uploaded image. Preserve the garment type, silhouette, color, fabric, graphics, logos if present, seams and trim. ' +
    'Use a plain light gray studio background, natural lighting, and a front or slight three-quarter pose. ' +
    'Show the model’s head and the full garment. Plain neutral styling for any other pieces. No text overlays.');
  request.set('size', '1024x1536');
  request.set('quality', 'medium');
  request.set('output_format', 'webp');
  const response = await fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey },
    body: request,
    signal: AbortSignal.timeout(240_000)
  });
  if (!response.ok) throw new Error('Image provider returned HTTP ' + response.status);
  const result = await response.json();
  const image = Buffer.from(result.data?.[0]?.b64_json || '', 'base64');
  if (imageExtension(image) !== 'webp') throw new Error('Image provider did not return a WebP image');
  return image;
}
