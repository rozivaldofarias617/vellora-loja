import React, { useEffect, useState } from 'react';
import { getUser, login, logout } from '@netlify/identity';
import { ArrowLeft, LogOut, Plus, Pencil, Trash2, ImagePlus, Package, RefreshCw } from 'lucide-react';
import './admin.css';

const CATEGORIES = ['Perfumes', 'Maquiagem', 'Acessórios', 'Cabelos', 'Skincare', 'Bolsas', 'Cama e Banho'];

export default function AdminPanel() {
  const [email, setEmail] = useState('rozivaldofarias617@gmail.com');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [form, setForm] = useState({ name: '', category: 'Perfumes', price: '', stock: '0', description: '', image: '', active: true });

  async function loadProducts() {
    const response = await fetch('/.netlify/functions/products');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Erro ao carregar produtos.');
    setProducts(data.products || []);
  }

  async function loadOrders() {
    setOrdersLoading(true);
    try {
      const response = await fetch('/.netlify/functions/orders');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Erro ao carregar pedidos.');
      setOrders(data.orders || []);
    } finally { setOrdersLoading(false); }
  }

  async function updateOrderStatus(orderId, status) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/.netlify/functions/orders', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId, status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível atualizar o pedido.');
      setOrders(current => current.map(order => order.orderId === orderId ? data.order : order));
      setMessage('Status do pedido atualizado.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    let mounted = true;
    getUser().then(async (current) => {
      if (!mounted) return;
      setUser(current);
      if (current?.roles?.includes('admin')) {
        try { await Promise.all([loadProducts(), loadOrders()]); } catch (error) { setMessage(error.message); }
      }
      setLoading(false);
    }).catch(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  async function enter(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await login(email.trim().toLowerCase(), password);
      let current = await getUser();
      if (!current) throw new Error('Não foi possível confirmar o login.');
      if (!current.roles?.includes('admin')) {
        const response = await fetch('/.netlify/functions/admin-bootstrap', { method: 'POST' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Esta conta não pode administrar a loja.');
        await logout();
        await login(email.trim().toLowerCase(), password);
        current = await getUser();
      }
      if (!current?.roles?.includes('admin')) throw new Error('Permissão ainda não atualizada. Saia e entre novamente.');
      setUser(current);
      setPassword('');
      await Promise.all([loadProducts(), loadOrders()]);
    } catch (error) {
      setMessage(error.message || 'Não foi possível entrar. Confira seu e-mail e senha.');
    } finally {
      setBusy(false);
    }
  }

  function startNew() {
    setEditing(null);
    setImageFile(null);
    setForm({ name: '', category: 'Perfumes', price: '', stock: '0', description: '', image: '', active: true });
    setFormOpen(true);
  }

  function startEdit(product) {
    setEditing(product.id);
    setImageFile(null);
    setForm({ name: product.name, category: product.category, price: String(product.price), stock: String(product.stock ?? 0), description: product.description || '', image: product.image || '', active: product.active !== false });
    setFormOpen(true);
  }

  async function saveProduct(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      let image = form.image;
      if (imageFile) {
        const body = new FormData();
        body.append('image', imageFile);
        const upload = await fetch('/.netlify/functions/product-image', { method: 'POST', body });
        const uploaded = await upload.json();
        if (!upload.ok) throw new Error(uploaded.error || 'Falha ao enviar foto.');
        image = uploaded.image;
      }
      const payload = { ...form, price: Number(form.price), stock: Number(form.stock), image, ...(editing ? { id: editing } : {}) };
      const response = await fetch('/.netlify/functions/products', { method: editing ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Não foi possível salvar.');
      await loadProducts();
      setFormOpen(false);
      setMessage(editing ? 'Produto atualizado.' : 'Produto cadastrado.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeProduct(id) {
    if (!window.confirm('Deseja excluir este produto?')) return;
    setBusy(true);
    try {
      const response = await fetch('/.netlify/functions/products', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Não foi possível excluir.');
      await loadProducts();
      setMessage('Produto excluído.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function exit() {
    await logout();
    setUser(null);
    setProducts([]);
    setOrders([]);
    setMessage('Você saiu da administração.');
  }

  if (loading) return <main className="admin-page"><div className="admin-card">Verificando acesso...</div></main>;

  if (!user?.roles?.includes('admin')) return (
    <main className="admin-page">
      <section className="admin-card login-card">
        <a className="admin-brand" href="/"><span>V</span> VELLORA</a>
        <p className="admin-kicker">ÁREA RESTRITA</p>
        <h1>Administração</h1>
        <p className="admin-subtitle">Entre com sua conta autorizada para gerenciar a loja.</p>
        <form onSubmit={enter} className="admin-form">
          <label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="username" /></label>
          <label>Senha<input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" /></label>
          {message && <p className="admin-message">{message}</p>}
          <button className="admin-primary" disabled={busy}>{busy ? 'Entrando...' : 'Entrar'}</button>
        </form>
        <a className="admin-back" href="/"> <ArrowLeft size={15}/> Voltar à loja</a>
      </section>
    </main>
  );

  return (
    <main className="admin-dashboard">
      <header className="admin-topbar">
        <a className="admin-brand" href="/"><span>V</span> VELLORA</a>
        <div><span>{user.email}</span><button onClick={exit}><LogOut size={16}/> Sair</button></div>
      </header>
      <section className="admin-content">
        <div className="admin-title-row">
          <div><p className="admin-kicker">PAINEL DA LOJA</p><h1>Produtos</h1><p className="admin-subtitle">Cadastre e organize os produtos da VELLORA.</p></div>
          <button className="admin-primary add-button" onClick={startNew}><Plus size={17}/> Novo produto</button>
        </div>
        {message && <p className="admin-message">{message}</p>}
        <div className="admin-list-heading orders-heading"><h2><Package size={19}/> Pedidos ({orders.length})</h2><button onClick={() => loadOrders()} disabled={ordersLoading}><RefreshCw size={15}/> {ordersLoading ? 'Atualizando...' : 'Atualizar pedidos'}</button></div>
        {orders.length === 0 ? <div className="admin-empty orders-empty"><Package size={30}/><h3>Nenhum pedido recebido</h3><p>Quando um cliente finalizar uma compra, o pedido aparecerá aqui.</p></div> : <div className="admin-orders-list">{orders.map(order => <article className="admin-order" key={order.orderId}>
          <div className="admin-order-top"><div><strong>{order.customer?.name || 'Cliente'}</strong><small>{order.orderId} · {new Date(order.createdAt).toLocaleString('pt-BR')}</small></div><select value={order.status || 'Novo'} disabled={busy} onChange={e => updateOrderStatus(order.orderId,e.target.value)}><option>Novo</option><option>Em andamento</option><option>Concluído</option><option>Cancelado</option></select></div>
          <div className="admin-order-contact"><span>{order.customer?.phone}</span><a href={'https://wa.me/55' + String(order.customer?.phone || '').replace(/\\D/g,'')} target="_blank" rel="noreferrer">Abrir WhatsApp</a></div>
          <div className="admin-order-items">{(order.items || []).map((item,index) => <div key={item.id || index}><span>{item.quantity}x {item.name}</span><b>R$ {(Number(item.price)*Number(item.quantity)).toFixed(2).replace('.', ',')}</b></div>)}</div>
          <div className="admin-order-details"><span>{order.customer?.fulfillment === 'Entrega' ? 'Entrega' : 'Retirada'} · {order.customer?.payment}</span><strong>Total: R$ {Number(order.total).toFixed(2).replace('.', ',')}</strong></div>
          {order.customer?.fulfillment === 'Entrega' && <p className="admin-order-address">{order.customer.address}, {order.customer.neighborhood}{order.customer.reference ? ' · Ref.: ' + order.customer.reference : ''}</p>}
          {order.customer?.notes && <p className="admin-order-address">Observações: {order.customer.notes}</p>}
        </article>)}</div>}
        {formOpen && <form className="product-form" onSubmit={saveProduct}>
          <div className="form-heading"><h2>{editing ? 'Editar produto' : 'Cadastrar produto'}</h2><button type="button" onClick={() => setFormOpen(false)}>Cancelar</button></div>
          <div className="admin-form-grid">
            <label>Nome do produto<input value={form.name} onChange={e => setForm({...form,name:e.target.value})} required /></label>
            <label>Categoria<select value={form.category} onChange={e => setForm({...form,category:e.target.value})}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
            <label>Preço (R$)<input type="number" min="0" step="0.01" value={form.price} onChange={e => setForm({...form,price:e.target.value})} required /></label>
            <label>Estoque<input type="number" min="0" step="1" value={form.stock} onChange={e => setForm({...form,stock:e.target.value})} /></label>
            <label className="wide-field">Descrição<textarea rows="3" value={form.description} onChange={e => setForm({...form,description:e.target.value})} /></label>
            <label className="wide-field image-field"><span>Foto do produto (máximo 4 MB)</span><input type="file" accept="image/*" onChange={e => setImageFile(e.target.files?.[0] || null)} />{form.image && !imageFile && <small>Foto atual já cadastrada.</small>}</label>
          </div>
          <label className="active-check"><input type="checkbox" checked={form.active} onChange={e => setForm({...form,active:e.target.checked})}/> Produto visível na loja</label>
          <button className="admin-primary" disabled={busy}>{busy ? 'Salvando...' : 'Salvar produto'}</button>
        </form>}
        <div className="admin-list-heading"><h2><Package size={19}/> Catálogo ({products.length})</h2><button onClick={() => loadProducts()}><RefreshCw size={15}/> Atualizar</button></div>
        {products.length === 0 ? <div className="admin-empty"><Package size={30}/><h3>Nenhum produto cadastrado</h3><p>Adicione o primeiro produto para começar a montar sua vitrine.</p><button className="admin-primary" onClick={startNew}><Plus size={16}/> Cadastrar primeiro produto</button></div> :
          <div className="admin-product-list">{products.map(product => <article className="admin-product" key={product.id}>
            {product.image ? <img src={product.image} alt={product.name}/> : <div className="product-placeholder"><ImagePlus/></div>}
            <div className="admin-product-info"><strong>{product.name}</strong><small>{product.category} · Estoque: {product.stock}</small><b>R$ {Number(product.price).toFixed(2).replace('.', ',')}</b><small>{product.active === false ? 'Oculto na loja' : 'Visível na loja'}</small></div>
            <div className="product-actions"><button onClick={() => startEdit(product)} aria-label="Editar"><Pencil size={17}/></button><button onClick={() => removeProduct(product.id)} aria-label="Excluir"><Trash2 size={17}/></button></div>
          </article>)}</div>}
      </section>
    </main>
  );
}
