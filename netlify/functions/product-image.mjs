import { getUser } from '@netlify/identity';
import { getStore } from '@netlify/blobs';

export default async (req) => {
  try {
    // Create the store per invocation so a warm function does not retain an expired Blobs token.
    const store = getStore({ name: 'vellora-imagens', consistency: 'strong' });
    const url = new URL(req.url);
    if (req.method === 'GET') {
      const key = url.searchParams.get('key') || '';
      if (!key.startsWith('products/')) return new Response('Not found', { status: 404 });
      const image = await store.get(key, { type: 'blob' });
      if (!image) return new Response('Not found', { status: 404 });
      return new Response(image, { headers: { 'Content-Type': image.type || 'application/octet-stream', 'Cache-Control': 'public, max-age=86400' } });
    }
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const user = await getUser();
    if (!user) return Response.json({ error: 'Faça login para continuar.' }, { status: 401 });
    if (!user.roles?.includes('admin')) return Response.json({ error: 'Acesso restrito à administração.' }, { status: 403 });

    const form = await req.formData();
    const file = form.get('image');
    if (!(file instanceof File) || !file.type.startsWith('image/')) return Response.json({ error: 'Selecione uma imagem válida.' }, { status: 400 });
    if (file.size > 4 * 1024 * 1024) return Response.json({ error: 'A imagem deve ter no máximo 4 MB.' }, { status: 400 });
    const extension = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const key = 'products/' + crypto.randomUUID() + '.' + extension;
    await store.set(key, file, { metadata: { contentType: file.type } });
    return Response.json({ image: '/.netlify/functions/product-image?key=' + encodeURIComponent(key) });
  } catch (error) {
    console.error('product image function:', error);
    return Response.json({ error: 'Não foi possível enviar a imagem.' }, { status: 500 });
  }
};
