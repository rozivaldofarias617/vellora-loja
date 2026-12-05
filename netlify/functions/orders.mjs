import { getUser } from '@netlify/identity';
import { getStore } from '@netlify/blobs';

async function requireAdmin() {
  const user = await getUser();
  if (!user) return { response: Response.json({ error: 'Faça login para continuar.' }, { status: 401 }) };
  if (!user.roles?.includes('admin')) return { response: Response.json({ error: 'Acesso restrito à administração.' }, { status: 403 }) };
  return { user };
}

export default async (req) => {
  try {
    const store = getStore({ name: 'vellora-pedidos', consistency: 'strong' });
    if (req.method === 'POST') {
      const body = await req.json();
      const customer = body.customer || {};
      if (!String(customer.name || '').trim() || !/^\d{10,13}$/.test(String(customer.phone || '').replace(/\D/g, ''))) {
        return Response.json({ error: 'Informe nome e telefone válido com DDD.' }, { status: 400 });
      }
      if (!['Entrega', 'Retirada'].includes(customer.fulfillment) || !['Pix', 'Dinheiro', 'Cartão'].includes(customer.payment)) {
        return Response.json({ error: 'Selecione entrega/retirada e uma forma de pagamento válida.' }, { status: 400 });
      }
      if (customer.fulfillment === 'Entrega' && (!String(customer.address || '').trim() || !String(customer.neighborhood || '').trim())) {
        return Response.json({ error: 'Informe endereço e bairro para entrega.' }, { status: 400 });
      }
      if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
        return Response.json({ error: 'Seu carrinho está vazio ou contém itens demais.' }, { status: 400 });
      }
      const catalogStore = getStore({ name: 'vellora-catalogo', consistency: 'strong' });
      const catalog = await catalogStore.get('products.json', { type: 'json' });
      const products = Array.isArray(catalog) ? catalog : [];
      const items = [];
      for (const requested of body.items) {
        const product = products.find((p) => p.id === requested.id && p.active !== false);
        const quantity = Math.floor(Number(requested.quantity));
        if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > Number(product.stock)) {
          return Response.json({ error: 'Um produto do pedido não está mais disponível na quantidade escolhida. Atualize a loja e tente novamente.' }, { status: 409 });
        }
        items.push({ id: product.id, name: product.name, price: Number(product.price), quantity });
      }
      const total = Number(items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2));
      const orderId = 'VEL-' + Date.now().toString(36).toUpperCase();
      const order = {
        orderId,
        customer: {
          name: String(customer.name).trim().slice(0, 120),
          phone: String(customer.phone).replace(/\D/g, '').slice(0, 13),
          fulfillment: customer.fulfillment,
          address: String(customer.address || '').trim().slice(0, 250),
          neighborhood: String(customer.neighborhood || '').trim().slice(0, 100),
          reference: String(customer.reference || '').trim().slice(0, 180),
          payment: customer.payment,
          notes: String(customer.notes || '').trim().slice(0, 500)
        },
        items,
        total,
        status: 'Novo',
        createdAt: new Date().toISOString()
      };
      const existing = await store.get('orders.json', { type: 'json' });
      const allOrders = Array.isArray(existing) ? existing : [];
      allOrders.unshift(order);
      await store.setJSON('orders.json', allOrders);
      return Response.json({ ok: true, orderId, total }, { status: 201 });
    }

    const auth = await requireAdmin();
    if (auth.response) return auth.response;
    const orders = await store.get('orders.json', { type: 'json' });
    const allOrders = Array.isArray(orders) ? orders : [];
    if (req.method === 'GET') return Response.json({ orders: allOrders });

    if (req.method === 'PUT') {
      const body = await req.json();
      if (!body.orderId || !['Novo', 'Em andamento', 'Concluído', 'Cancelado'].includes(body.status)) {
        return Response.json({ error: 'Pedido ou status inválido.' }, { status: 400 });
      }
      const index = allOrders.findIndex((order) => order.orderId === body.orderId);
      if (index < 0) return Response.json({ error: 'Pedido não encontrado.' }, { status: 404 });
      allOrders[index] = { ...allOrders[index], status: body.status, updatedAt: new Date().toISOString() };
      await store.setJSON('orders.json', allOrders);
      return Response.json({ order: allOrders[index] });
    }
    return new Response('Method not allowed', { status: 405 });
  } catch (error) {
    console.error('orders function:', error);
    return Response.json({ error: 'Não foi possível acessar os pedidos agora.' }, { status: 500 });
  }
};
