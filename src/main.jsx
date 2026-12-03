import React, { useEffect, useMemo, useState } from 'react';
import { acceptInvite, handleAuthCallback } from '@netlify/identity';
import { createRoot } from 'react-dom/client';
import { Search, ShoppingBag, Menu, ArrowRight, Sparkles, Heart, Instagram, MessageCircle, X } from 'lucide-react';
import './style.css';
import AdminPanel from './AdminPanel.jsx';

const categories = ['Todos', 'Perfumes', 'Maquiagem', 'Acessórios', 'Cabelos', 'Skincare', 'Bolsas', 'Cama e Banho'];

function App() {
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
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
          <button className="icon-button bag-button" aria-label="Abrir sacola" onClick={() => setCartOpen(true)}><ShoppingBag size={21}/><span>0</span></button>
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
          </div> : <div className="product-grid">{visibleProducts.map((product) => <article className="store-product" key={product.id}>{product.image ? <img src={product.image} alt={product.name}/> : <div className="store-product-placeholder"><ShoppingBag size={25}/></div>}<div className="store-product-info"><span>{product.category}</span><h3>{product.name}</h3>{product.description && <p>{product.description}</p>}<strong>R$ {Number(product.price).toFixed(2).replace('.', ',')}</strong><small>{product.stock > 0 ? 'Disponível' : 'Consulte disponibilidade'}</small></div></article>)}</div>}
        </section>

        <section className="quote-section" id="sobre"><span className="quote-mark">“</span><p>Não é apenas sobre o que você usa.<br/><em>É sobre como você se sente.</em></p><span className="quote-brand">VELLORA — SEU ENCANTO, SEU ESTILO.</span></section>
      </main>

      <footer className="footer">
        <div className="footer-main"><a className="brand footer-brand" href="#"><span className="brand-symbol">V</span><span className="brand-word">VELLORA<small>SEU ENCANTO, SEU ESTILO.</small></span></a><p>Seu momento. Sua beleza. Seu estilo.</p><div className="footer-links"><a className="social-link" href="#contato"><Instagram size={17}/> Acompanhe novidades</a><a className="admin-footer-link" href="/admin">Área administrativa</a></div></div>
        <div className="footer-bottom"><span>© 2026 VELLORA. Todos os direitos reservados.</span><span>*Entrega grátis conforme área atendida.</span></div>
      </footer>

      {cartOpen && <div className="modal-backdrop" onClick={() => setCartOpen(false)}><aside className="cart-panel" onClick={(e) => e.stopPropagation()}><div className="cart-heading"><h2>Sua sacola</h2><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Fechar"><X/></button></div><div className="cart-empty"><ShoppingBag size={30}/><h3>Sua sacola está vazia</h3><p>Quando você escolher seus produtos, eles aparecerão aqui.</p><button className="primary-button" onClick={() => setCartOpen(false)}>Continuar explorando</button></div></aside></div>}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App/>);