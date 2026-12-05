import React, { useEffect, useMemo, useState } from 'react';
import { acceptInvite, handleAuthCallback } from '@netlify/identity';
import { createRoot } from 'react-dom/client';
import { Search, ShoppingBag, Menu, ArrowRight, Sparkles, Heart, Instagram, MessageCircle, X, Plus, Minus, Trash2 } from 'lucide-react';
import './style.css';
import AdminPanel from './AdminPanel.jsx';

const categories = ['Todos', 'Perfumes', 'Maquiagem', 'Acessórios', 'Cabelos', 'Skincare', 'Bolsas', 'Cama e Banho'];

function App() {
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [sendingOrder, setSendingOrder] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [customer, setCustomer] = useState({ name: '', phone: '', fulfillment: 'Entrega', address: '', neighborhood: '', reference: '', payment: 'Pix', notes: '' });
  const [mobileMenu, setMobileMenu] = useState(false);
  const [inviteToken, setInviteToken] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [invitePasswordConfirm, setInvitePasswordConfirm] = useState('');
  const [inviteStatus, setInviteStatus] = useState('checking');
  const [inviteMessage, setInviteMessage] = useState('');

  useEffect(() => {
    let active = true;
    handleAuthCallback()
      .then((result) => {
        if (!active) return;
        if (result?.type === 'invite' && result.token) {
          setInviteToken(result.token);
          setInviteStatus('ready');
        } else {
          setInviteStatus('none');
        }
      })
      .catch(() => {
        if (active) {
          setInviteStatus('error');
          setInviteMessage('Não foi possível validar o convite. Peça um novo convite na área de usuários da Netlify.');
        }
      });
    return () => { active = false; };
  }, []);

  async function finishInvite(event) {
    event.preventDefault();
    if (invitePassword.length < 8) {
      setInviteMessage('A senha precisa ter pelo menos 8 caracteres.');
      return;
    }
    if (invitePassword !== invitePasswordConfirm) {
      setInviteMessage('As senhas não são iguais. Confira e tente novamente.');
      return;
    }
    setInviteStatus('saving');
    setInviteMessage('');
    try {
      await acceptInvite(inviteToken, invitePassword);
      setInviteStatus('done');
      setInviteMessage('Convite aceito! Sua conta foi criada. Agora você já pode entrar com seu e-mail e senha.');
    } catch (error) {
      setInviteStatus('ready');
      setInviteMessage(error?.message || 'Não foi possível concluir o convite. Confira o link ou solicite um novo convite.');
    }
  }

  const [products, setProducts] = useState([]);
  useEffect(() => {
    fetch('/.netlify/functions/products').then((response) => response.json()).then((data) => setProducts((data.products || []).filter((item) => item.active !== false))).catch(() => setProducts([]));
  }, []);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  function addToCart(product) {
    if (Number(product.stock) <= 0) return;
    setCart((current) => {
      const found = current.find((item) => item.id === product.id);
      if (found) return current.map((item) => item.id === product.id ? { ...item, quantity: Math.min(item.quantity + 1, Number(product.stock)) } : item);
      return [...current, { ...product, quantity: 1 }];
    });
    setCartOpen(true);
  }
  function changeQuantity(id, delta) {
    setCart((current) => current.map((item) => item.id === id ? { ...item, quantity: Math.min(Number(item.stock), item.quantity + delta) } : item).filter((item) => item.quantity > 0));
  }
  async function submitOrder(event) {
    event.preventDefault();
    setOrderError('');
    setSendingOrder(true);
    const order = { customer: { ...customer, phone: customer.phone.replace(/\D/g, '') }, items: cart.map(({ id, name, price, quantity }) => ({ id, name, price: Number(price), quantity })), total: Number(cartTotal.toFixed(2)), status: 'Novo' };
    try {
      const response = await fetch('/.netlify/functions/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Não foi possível registrar seu pedido.');
      const lines = order.items.map((item) => '• ' + item.quantity + 'x ' + item.name + ' — R$ ' + (item.price * item.quantity).toFixed(2).replace('.', ',')).join('\n');
      const message = 'Olá! Quero finalizar meu pedido na VELLORA.\n\nPedido: ' + result.orderId + '\n' + lines + '\n\nTotal: R$ ' + order.total.toFixed(2).replace('.', ',') + '\n\nNome: ' + customer.name + '\nTelefone: ' + customer.phone + '\nTipo: ' + customer.fulfillment + '\n' + (customer.fulfillment === 'Entrega' ? 'Endereço: ' + customer.address + '\nBairro: ' + customer.neighborhood + '\nReferência: ' + customer.reference + '\n' : '') + 'Pagamento: ' + customer.payment + '\nObservações: ' + (customer.notes || 'Nenhuma');
      setCart([]);
      setCheckoutOpen(false);
      setCartOpen(false);
      window.location.href = 'https://wa.me/559285918933?text=' + encodeURIComponent(message);
    } catch (error) {
      setOrderError(error.message || 'Erro ao enviar pedido. Tente novamente.');
    } finally { setSendingOrder(false); }
  }
  const visibleProducts = useMemo(() => products.filter((item) => {
    const matchesCategory = category === 'Todos' || item.category === category;
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  }), [category, search]);

  if (window.location.pathname.startsWith('/admin')) return <AdminPanel />;

  if (inviteStatus !== 'none') {
    return (
      <main className="invite-screen">
        <section className="invite-card">
          <a className="brand invite-brand" href="/" aria-label="VELLORA">
            <span className="brand-symbol">V</span>
            <span className="brand-word">VELLORA<small>SEU ENCANTO, SEU ESTILO.</small></span>
          </a>
          {inviteStatus === 'checking' && (
            <>
              <h1>Verificando convite</h1>
              <p>Aguarde enquanto confirmamos seu convite de acesso.</p>
            </>
          )}
          {inviteStatus === 'ready' && (
            <>
              <h1>Crie sua senha</h1>
              <p>Seu convite foi reconhecido. Escolha uma senha para ativar sua conta de acesso à VELLORA.</p>
              <form onSubmit={finishInvite}>
                <label>Nova senha
                  <input type="password" autoComplete="new-password" minLength="8" value={invitePassword} onChange={(e) => setInvitePassword(e.target.value)} required />
                </label>
                <label>Confirme sua senha
                  <input type="password" autoComplete="new-password" minLength="8" value={invitePasswordConfirm} onChange={(e) => setInvitePasswordConfirm(e.target.value)} required />
                </label>
                {inviteMessage && <p className="invite-error" role="alert">{inviteMessage}</p>}
                <button className="primary-button" type="submit">Ativar minha conta <ArrowRight size={17}/></button>
              </form>
            </>
          )}
          {inviteStatus === 'saving' && (
            <>
              <h1>Ativando sua conta</h1>
              <p>Aguarde. Estamos concluindo a ativação do seu acesso.</p>
            </>
          )}
          {inviteStatus === 'done' && (
            <>
              <h1>Conta ativada!</h1>
              <p>{inviteMessage}</p>
              <a className="primary-button" href="/">Voltar para a VELLORA <ArrowRight size={17}/></a>
            </>
          )}
          {inviteStatus === 'error' && (
            <>
              <h1>Não foi possível validar</h1>
              <p>{inviteMessage}</p>
              <a className="primary-button" href="/">Voltar para a loja <ArrowRight size={17}/></a>
            </>
          )}
        </section>
      </main>
    );
  }

  return (
    <div className="site-shell">
      <div className="announcement">UM TOQUE DE BELEZA PARA TODOS OS DIAS <span>✦</span> ENTREGA GRÁTIS*</div>
      <header className="header">
        <button className="icon-button mobile-toggle" aria-label="Abrir menu" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={22}/></button>
        <a className="brand" href="#" aria-label="VELLORA início">
          <span className="brand-symbol">V</span>
          <span className="brand-word">VELLORA<small>SEU ENCANTO, SEU ESTILO.</small></span>
        </a>
        <nav className={mobileMenu ? 'nav nav-open' : 'nav'}>
          <a href="#inicio" onClick={() => setMobileMenu(false)}>Início</a>
          <a href="#categorias" onClick={() => setMobileMenu(false)}>Categorias</a>
          <a href="#colecao" onClick={() => setMobileMenu(false)}>Coleção</a>
          <a href="#sobre" onClick={() => setMobileMenu(false)}>Sobre nós</a>
        </nav>
        <div className="header-actions">
          <label className="search-box"><Search size={17}/><input aria-label="Buscar produtos" placeholder="Buscar produtos..." value={search} onChange={(e) => setSearch(e.target.value)}/></label>
          <button className="icon-button bag-button" aria-label="Abrir sacola" onClick={() => setCartOpen(true)}><ShoppingBag size={21}/><span>{cartCount}</span></button>
        </div>
      </header>

      <main>
        <section className="hero" id="inicio">
          <div className="hero-copy">
            <div className="eyebrow"><Sparkles size={15}/> BELEZA QUE TEM A SUA ESSÊNCIA</div>
            <h1>Seu encanto,<br/><em>seu estilo.</em></h1>
            <p>Descubra pequenos detalhes que fazem você se sentir ainda mais especial. Uma seleção feita para realçar sua beleza todos os dias.</p>
            <a className="primary-button" href="#colecao">Explorar coleção <ArrowRight size={17}/></a>
            <div className="hero-note"><span className="note-line"></span> BELEZA • AUTENTICIDADE • VOCÊ</div>
          </div>
          <div className="hero-art" aria-label="Composição elegante em tons naturais">
            <div className="art-circle"></div>
            <div className="art-card art-card-back"></div>
            <div className="art-bottle"><div className="bottle-cap"></div><div className="bottle-label">VELLORA<br/><small>ESSENCE</small></div></div>
            <div className="art-flower">✳</div>
            <div className="art-caption">A beleza está<br/>nos detalhes.</div>
            <div className="art-number">01 / 06</div>
          </div>
        </section>

        {products.length > 0 && <section className="featured-strip" aria-label="Produtos em destaque">
          <div className="featured-heading">
            <span className="eyebrow">UM CONVITE PARA SE ENCANTAR</span>
            <h2>Descubra nossos <em>destaques</em></h2>
            <span className="featured-caption">PEÇAS ESCOLHIDAS COM CARINHO</span>
          </div>
          <div className="featured-window">
            <div className={products.length > 1 ? "featured-track is-moving" : "featured-track"}>
              {[...products.slice(0, 8), ...(products.length > 1 ? products.slice(0, 8) : [])].map((product, index) => <article className="featured-product" key={product.id + "-" + index}>
                {product.image ? <img src={product.image} alt={product.name} loading="lazy"/> : <div className="featured-placeholder"><ShoppingBag size={22}/></div>}
                <div className="featured-product-copy">
                  <span>{product.category}</span>
                  <h3>{product.name}</h3>
                  <strong>R$ {Number(product.price).toFixed(2).replace('.', ',')}</strong>
                  <button onClick={() => addToCart(product)} disabled={Number(product.stock) <= 0}>Adicionar à sacola <ArrowRight size={14}/></button>
                </div>
              </article>)}
            </div>
          </div>
          <a className="featured-link" href="#colecao">Explorar coleção completa <ArrowRight size={15}/></a>
        </section>}

        <section className="benefits">
          <div><span>✧</span><p><strong>Entrega grátis*</strong><small>Consulte nossa área de entrega</small></p></div>
          <div><span>♡</span><p><strong>Escolha com carinho</strong><small>Produtos para o seu dia a dia</small></p></div>
          <div><span>⌁</span><p><strong>Pedido fácil</strong><small>Compre pelo site ou WhatsApp</small></p></div>
        </section>

        <section className="category-section section-wrap" id="categorias">
          <div className="section-heading"><div><span className="eyebrow">ENCONTRE O QUE COMBINA COM VOCÊ</span><h2>Explore nossas <em>categorias</em></h2></div><span className="section-index">01 — CATEGORIAS</span></div>
          <div className="category-grid">
            {[
              ['Perfumes','01','◌'],['Maquiagem','02','✧'],['Acessórios','03','◇'],['Cabelos','04','⌁'],['Skincare','05','☼'],['Bolsas','06','▱'],['Cama e Banho','07','⌂']
            ].map(([name, number, symbol]) => <button key={name} className={category === name ? 'category-tile selected' : 'category-tile'} onClick={() => {setCategory(name); document.getElementById('colecao')?.scrollIntoView({behavior:'smooth'});}}>
              <span className="category-symbol">{symbol}</span><span className="category-name">{name}</span><span className="category-number">{number}</span><ArrowRight className="category-arrow" size={17}/>
            </button>)}
          </div>
        </section>

        <section className="collection section-wrap" id="colecao">
          <div className="section-heading"><div><span className="eyebrow">ESCOLHAS VELLORA</span><h2>Um mundo de <em>possibilidades</em></h2></div><span className="section-index">02 — NOSSA SELEÇÃO</span></div>
          <div className="filters">
            <div className="filter-list">{categories.map((item) => <button key={item} onClick={() => setCategory(item)} className={category === item ? 'filter active' : 'filter'}>{item}</button>)}</div>
            <span className="product-count">CATÁLOGO EM PREPARAÇÃO</span>
          </div>
          {visibleProducts.length === 0 ? <div className="empty-catalog">
            <div className="empty-icon"><ShoppingBag size={25}/></div>
            <span className="eyebrow">NOVIDADES A CAMINHO</span>
            <h3>{search ? 'Não encontramos esse produto.' : 'Estamos preparando nossa seleção.'}</h3>
            <p>{search ? 'Tente buscar por outro nome ou escolha uma categoria.' : 'Em breve você encontrará aqui perfumes, maquiagem, acessórios, cama e banho e muito mais. Estamos organizando cada detalhe para você.'}</p>
            <button className="text-button" onClick={() => {setSearch(''); setCategory('Todos');}}>Ver todas as categorias <ArrowRight size={16}/></button>
          </div> : <div className="product-grid">{visibleProducts.map((product) => <article className="store-product" key={product.id}>{product.image ? <img src={product.image} alt={product.name}/> : <div className="store-product-placeholder"><ShoppingBag size={25}/></div>}<div className="store-product-info"><span>{product.category}</span><h3>{product.name}</h3>{product.description && <p>{product.description}</p>}<strong>R$ {Number(product.price).toFixed(2).replace('.', ',')}</strong><small>{product.stock > 0 ? product.stock + ' disponível(is)' : 'Indisponível no momento'}</small><button className="add-cart-button" disabled={Number(product.stock) <= 0} onClick={() => addToCart(product)}><ShoppingBag size={15}/> Adicionar à sacola</button></div></article>)}</div>}
        </section>

        <section className="quote-section" id="sobre"><span className="quote-mark">“</span><p>Não é apenas sobre o que você usa.<br/><em>É sobre como você se sente.</em></p><span className="quote-brand">VELLORA — SEU ENCANTO, SEU ESTILO.</span></section>
      </main>

      <footer className="footer">
        <div className="footer-main"><a className="brand footer-brand" href="#"><span className="brand-symbol">V</span><span className="brand-word">VELLORA<small>SEU ENCANTO, SEU ESTILO.</small></span></a><p>Seu momento. Sua beleza. Seu estilo.</p><div className="footer-links"><a className="social-link" href="#contato"><Instagram size={17}/> Acompanhe novidades</a><a className="admin-footer-link" href="/admin">Área administrativa</a></div></div>
        <div className="footer-bottom"><span>© 2026 VELLORA. Todos os direitos reservados.</span><span>*Entrega grátis conforme área atendida.</span></div>
      </footer>

      {cartOpen && <div className="modal-backdrop" onClick={() => setCartOpen(false)}><aside className="cart-panel" onClick={(e) => e.stopPropagation()}><div className="cart-heading"><h2>Sua sacola</h2><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Fechar"><X/></button></div>{cart.length === 0 ? <div className="cart-empty"><ShoppingBag size={30}/><h3>Sua sacola está vazia</h3><p>Quando você escolher seus produtos, eles aparecerão aqui.</p><button className="primary-button" onClick={() => setCartOpen(false)}>Continuar explorando</button></div> : <><div className="cart-items">{cart.map((item) => <div className="cart-item" key={item.id}><div className="cart-item-info"><strong>{item.name}</strong><small>R$ {Number(item.price).toFixed(2).replace('.', ',')}</small><div className="quantity-control"><button onClick={() => changeQuantity(item.id, -1)} aria-label="Diminuir"><Minus size={14}/></button><span>{item.quantity}</span><button onClick={() => changeQuantity(item.id, 1)} disabled={item.quantity >= Number(item.stock)} aria-label="Aumentar"><Plus size={14}/></button></div></div><button className="remove-item" onClick={() => setCart((current) => current.filter((p) => p.id !== item.id))} aria-label="Remover"><Trash2 size={17}/></button></div>)}</div><div className="cart-summary"><div><span>Subtotal</span><strong>R$ {cartTotal.toFixed(2).replace('.', ',')}</strong></div><small>Entrega grátis na área atendida.</small><button className="primary-button" onClick={() => {setCartOpen(false);setCheckoutOpen(true);}}>Continuar para finalização <ArrowRight size={16}/></button></div></>}</aside></div>}
      {checkoutOpen && <div className="modal-backdrop checkout-backdrop" onClick={() => !sendingOrder && setCheckoutOpen(false)}><section className="checkout-panel" onClick={(e) => e.stopPropagation()}><div className="cart-heading"><h2>Finalizar pedido</h2><button className="icon-button" onClick={() => setCheckoutOpen(false)} aria-label="Fechar"><X/></button></div><form className="checkout-form" onSubmit={submitOrder}><p className="checkout-intro">Só mais alguns dados para enviar seu pedido à VELLORA.</p><label>Nome completo<input required value={customer.name} onChange={(e) => setCustomer({...customer,name:e.target.value})} placeholder="Seu nome"/></label><label>WhatsApp / telefone<input required type="tel" value={customer.phone} onChange={(e) => setCustomer({...customer,phone:e.target.value})} placeholder="(92) 99999-9999"/></label><fieldset><legend>Como deseja receber?</legend><label className="choice"><input type="radio" name="fulfillment" checked={customer.fulfillment === 'Entrega'} onChange={() => setCustomer({...customer,fulfillment:'Entrega'})}/> Entrega grátis*</label><label className="choice"><input type="radio" name="fulfillment" checked={customer.fulfillment === 'Retirada'} onChange={() => setCustomer({...customer,fulfillment:'Retirada'})}/> Retirar com a loja</label></fieldset>{customer.fulfillment === 'Entrega' && <><label>Endereço completo<input required value={customer.address} onChange={(e) => setCustomer({...customer,address:e.target.value})} placeholder="Rua, número e complemento"/></label><label>Bairro<input required value={customer.neighborhood} onChange={(e) => setCustomer({...customer,neighborhood:e.target.value})} placeholder="Seu bairro"/></label><label>Ponto de referência<input value={customer.reference} onChange={(e) => setCustomer({...customer,reference:e.target.value})} placeholder="Opcional"/></label></>}<fieldset><legend>Forma de pagamento</legend>{['Pix','Dinheiro','Cartão'].map((method) => <label className="choice" key={method}><input type="radio" name="payment" checked={customer.payment === method} onChange={() => setCustomer({...customer,payment:method})}/> {method}{method === 'Pix' ? ' (confirmação manual)' : ' na entrega/retirada'}</label>)}</fieldset><label>Observações<textarea value={customer.notes} onChange={(e) => setCustomer({...customer,notes:e.target.value})} placeholder="Detalhes adicionais (opcional)"/></label><div className="checkout-total"><span>Total do pedido</span><strong>R$ {cartTotal.toFixed(2).replace('.', ',')}</strong></div><small className="delivery-note">*Entrega grátis conforme área atendida. A loja confirmará disponibilidade e pagamento.</small>{orderError && <p className="order-error" role="alert">{orderError}</p>}<button className="primary-button checkout-submit" type="submit" disabled={sendingOrder}>{sendingOrder ? 'Registrando pedido...' : 'Confirmar pedido e enviar pelo WhatsApp'} <ArrowRight size={16}/></button></form></section></div>}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App/>);