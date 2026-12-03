import { getUser } from '@netlify/identity';
import { getStore } from '@netlify/blobs';

const key = 'products.json';

async function readProducts(store) {
  const data = await store.get(key, { type: 'json' });
  return Array.isArray(data) ? data : [];
}

async function requireAdmin() {
  const user = await getUser();
  if (!user) return { response: Response.json({ error: 'Faça login para continuar.' }, { status: 401 }) };
  if (!user.roles?.includes('admin')) return { response: Response.json({ error: 'Acesso restrito à administração.' }, { status: 403 }) };
  return { user };
}

export default async (req) => {
  try {
    // Create the store per invocation so a warm function does not retain an expired Blobs token.
    const store = getStore({ name: 'vellora-catalogo', consistency: 'strong' });
    if (req.method === 'GET') return Response.json({ products: await readProducts(store) });

    const auth = await requireAdmin();
    if (auth.response) return auth.response;

    const products = await readProducts(store);
    if (req.method === 'POST') {
      const body = await req.json();
      if (!body.name?.trim() || !body.category || !Number.isFinite(Number(body.price)) || Number(body.price) < 0) {
        return Response.json({ error: 'Informe nome, categoria e preço válido.' }, { status: 400 });
      }
      const product = {
        id: crypto.randomUUID(),
        name: String(body.name).trim(),
        category: String(body.category),
        price: Number(body.price),
        stock: Math.max(0, Number(body.stock) || 0),
        description: String(body.description || '').trim(),
        image: String(body.image || ''),
        active: body.active !== false,
        createdAt: new Date().toISOString()
      };
      products.unshift(product);
      await store.setJSON(key, products);
      return Response.json({ product }, { status: 201 });
    }

    if (req.method === 'PUT') {
      const body = await req.json();
      const index = products.findIndex((item) => item.id === body.id);
      if (index < 0) return Response.json({ error: 'Produto não encontrado.' }, { status: 404 });
      if (!body.name?.trim() || !body.category || !Number.isFinite(Number(body.price)) || Number(body.price) < 0) {
        return Response.json({ error: 'Informe nome, categoria e preço válido.' }, { status: 400 });
      }
      products[index] = { ...products[index], name: String(body.name).trim(), category: String(body.category), price: Number(body.price), stock: Math.max(0, Number(body.stock) || 0), description: String(body.description || '').trim(), image: String(body.image || ''), active: body.active !== false, updatedAt: new Date().toISOString() };
      await store.setJSON(key, products);
      return Response.json({ product: products[index] });
    }

    if (req.method === 'DELETE') {
      const { id } = await req.json();
      const next = products.filter((item) => item.id !== id);
      if (next.length === products.length) return Response.json({ error: 'Produto não encontrado.' }, { status: 404 });
      await store.setJSON(key, next);
      return Response.json({ ok: true });
    }

    return new Response('Method not allowed', { status: 405 });
  } catch (error) {
    console.error('products function:', error);
    return Response.json({ error: 'Não foi possível acessar o catálogo agora.' }, { status: 500 });
  }
};
