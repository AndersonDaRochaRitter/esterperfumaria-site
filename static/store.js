(() => {
  const state = { config: {}, products: [], cart: loadCart(), selectedCatalog: '' };
  const $ = (id) => document.getElementById(id);
  const fmtMoney = (cents) => (Number(cents || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  function loadCart() {
    try { const raw = JSON.parse(localStorage.getItem('loja_cart') || '[]'); return Array.isArray(raw) ? raw.filter(x => x && x.id && Number(x.qty) > 0).map(x => ({ id: String(x.id), qty: Math.max(1, Math.min(99, Number(x.qty)||1)) })) : []; } catch { return []; }
  }
  function saveCart() { localStorage.setItem('loja_cart', JSON.stringify(state.cart)); }
  function cartCount() { return state.cart.reduce((s,i)=>s+i.qty,0); }
  function cartTotal() { let t=0; for(const it of state.cart){ const p=state.products.find(x=>x.id===it.id); if(p) t += (Number(p.price_cents)||0)*it.qty; } return t; }
  function toast(msg, kind='ok'){ const t=$('toast'); t.textContent=msg; t.className='toast show'+(kind==='error'?' error':''); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.remove('show'),2800); }

  async function loadData() {
    const [cfg, prods] = await Promise.all([
      fetch('./data/config.json', {cache:'no-store'}).then(r=>r.json()),
      fetch('./data/products.json', {cache:'no-store'}).then(r=>r.json()),
    ]);
    state.config = cfg || {};
    state.products = (Array.isArray(prods)?prods:[]).map(normalizeProduct);
  }
  function normalizeProduct(p){
    return {
      id: String(p.id || Math.random().toString(16).slice(2)),
      name: String(p.name || 'Produto'),
      description: String(p.description || ''),
      price_cents: Number(p.price_cents || 0),
      image: String(p.image || ''),
      active: p.active !== false,
      sort_order: Number(p.sort_order || 0),
      catalog: String(p.catalog || 'Geral'),
    };
  }
  function imgUrl(p){ if(!p.image) return ''; if(/^https?:\/\//i.test(p.image) || p.image.startsWith('data:') || p.image.startsWith('./') || p.image.startsWith('/')) return p.image; return './uploads/' + p.image.replace(/^\/+/, ''); }
  function logoUrl(){ const l = state.config.store_logo || ''; if(!l) return ''; if(/^https?:\/\//i.test(l) || l.startsWith('data:') || l.startsWith('./') || l.startsWith('/')) return l; return './uploads/' + l.replace(/^\/+/, ''); }

  function hexToSoft(hex){ try{ const h=hex.replace('#',''); if(h.length!==6) return '#e8f3ec'; const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16); const mix=c=>Math.round(c+(255-c)*0.86); return `rgb(${mix(r)},${mix(g)},${mix(b)})`; }catch{return '#e8f3ec';} }

  function applyConfig(){
    const c = state.config;
    const name = c.store_name || 'Minha Loja';
    $('storeName').textContent = name;
    $('storeSubtitle').textContent = c.store_subtitle || 'Escolha seus produtos e finalize pelo WhatsApp';
    document.title = name;
    const mark = $('brandMark');
    const lu = logoUrl();
    if (lu) {
      mark.classList.add('has-image'); mark.innerHTML='';
      const img=document.createElement('img'); img.src=lu; img.alt='Logo'; img.onerror=()=>{ mark.classList.remove('has-image'); mark.textContent=(name||'L').trim().charAt(0).toUpperCase()||'L'; };
      mark.appendChild(img);
    } else { mark.classList.remove('has-image'); mark.textContent=(name||'L').trim().charAt(0).toUpperCase()||'L'; }
    const accent = c.accent_color || '#2f8f5b';
    document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.style.setProperty('--accent-2', accent);
    document.documentElement.style.setProperty('--accent-soft', hexToSoft(accent));
    const wa = (c.whatsapp_number||'').replace(/\D/g,'');
    $('footerInfo').textContent = wa ? `WhatsApp: +${wa}` : 'WhatsApp não configurado';
    $('whatsWarn').hidden = !!wa;
  }

  function visibleProducts(){ return state.products.filter(p=>p.active).sort((a,b)=>(a.sort_order-b.sort_order)||a.name.localeCompare(b.name)); }
  function catalogs(){ return [...new Set(visibleProducts().map(p=>p.catalog||'Geral'))]; }
  function renderFilters(){
    const cats = catalogs();
    const wrap = $('catalogFilters');
    if (cats.length <= 1){ wrap.innerHTML=''; wrap.style.display='none'; state.selectedCatalog=''; return; }
    wrap.style.display='';
    if (state.selectedCatalog && !cats.includes(state.selectedCatalog)) state.selectedCatalog='';
    const btn=(id,label)=>`<button class="filter-pill ${state.selectedCatalog===id?'active':''}" data-filter="${esc(id)}">${esc(label)}</button>`;
    wrap.innerHTML = btn('', 'Todos') + cats.map(c=>btn(c,c)).join('');
  }
  function filtered(){ let items=visibleProducts(); if(state.selectedCatalog) items=items.filter(p=>(p.catalog||'Geral')===state.selectedCatalog); return items; }
  function renderProducts(){
    const grid = $('productGrid');
    const items = filtered();
    $('catalogNote').textContent = `${visibleProducts().length} produto(s) disponível(is)`;
    if(!items.length){ grid.innerHTML = '<div class="empty-state">Nenhum produto disponível no momento.</div>'; return; }
    grid.innerHTML = items.map(p=>{
      const u = imgUrl(p);
      const img = u ? `<img src="${esc(u)}" alt="${esc(p.name)}" loading="lazy">` : `<div class="product-placeholder">Sem imagem</div>`;
      const desc = p.description ? `<p class="product-desc">${esc(p.description)}</p>` : '';
      const cat = (catalogs().length>1) ? `<div class="product-cat">${esc(p.catalog||'Geral')}</div>` : '';
      return `<article class="product-card">
        <div class="product-media">${img}</div>
        <div class="product-body">
          ${cat}
          <h3 class="product-name">${esc(p.name)}</h3>
          ${desc}
          <div class="product-bottom">
            <div class="product-price">${esc(fmtMoney(p.price_cents))}</div>
            <button class="btn primary add-btn" data-add="${esc(p.id)}">Adicionar</button>
          </div>
        </div>
      </article>`;
    }).join('');
  }

  function renderCart(){
    state.cart = state.cart.filter(it => state.products.find(p=>p.id===it.id && p.active));
    saveCart();
    const wrap = $('cartItems');
    if(!state.cart.length){ wrap.innerHTML = '<div class="empty-cart">Seu carrinho está vazio.</div>'; }
    else {
      wrap.innerHTML = state.cart.map(it=>{
        const p = state.products.find(x=>x.id===it.id); if(!p) return '';
        const u = imgUrl(p);
        const thumb = u ? `<img class="cart-thumb" src="${esc(u)}" alt="${esc(p.name)}">` : `<div class="cart-thumb placeholder">foto</div>`;
        return `<div class="cart-item">${thumb}<div>
          <div class="cart-item-name">${esc(p.name)}</div>
          <div class="cart-item-price">${esc(fmtMoney(p.price_cents))}</div>
          <button class="cart-remove" data-remove="${esc(p.id)}">Remover</button>
        </div><div class="qty">
          <button type="button" data-dec="${esc(p.id)}" aria-label="Diminuir">-</button>
          <span>${it.qty}</span>
          <button type="button" data-inc="${esc(p.id)}" aria-label="Aumentar">+</button>
        </div></div>`;
      }).join('');
    }
    $('cartCount').textContent = String(cartCount());
    $('cartTotal').textContent = fmtMoney(cartTotal());
  }

  function addToCart(id){ const p=state.products.find(x=>x.id===id&&x.active); if(!p) return; const it=state.cart.find(x=>x.id===id); if(it) it.qty=Math.min(99,it.qty+1); else state.cart.push({id,qty:1}); saveCart(); renderCart(); openCart(); toast('Produto adicionado ao carrinho.'); }
  function inc(id){ const it=state.cart.find(x=>x.id===id); if(it){ it.qty=Math.min(99,it.qty+1); saveCart(); renderCart(); } }
  function dec(id){ const it=state.cart.find(x=>x.id===id); if(!it) return; it.qty-=1; if(it.qty<=0) state.cart=state.cart.filter(x=>x.id!==id); saveCart(); renderCart(); }
  function rem(id){ state.cart=state.cart.filter(x=>x.id!==id); saveCart(); renderCart(); }
  function openCart(){ $('cartPanel').classList.add('open'); }
  function closeCart(){ $('cartPanel').classList.remove('open'); }

  function checkout(){
    if(!state.cart.length){ toast('Seu carrinho está vazio.','error'); openCart(); return; }
    const number = String(state.config.whatsapp_number||'').replace(/\D/g,'');
    if(!number){ toast('WhatsApp da loja não configurado. Edite data/config.json.','error'); return; }
    const lines=[]; let total=0;
    for(const it of state.cart){ const p=state.products.find(x=>x.id===it.id&&x.active); if(!p) continue; const sub=p.price_cents*it.qty; total+=sub; lines.push(`- ${it.qty}x ${p.name} (${fmtMoney(p.price_cents)}) = ${fmtMoney(sub)}`); }
    if(!lines.length){ toast('Nenhum item válido no carrinho.','error'); return; }
    const name = $('customerName').value.trim();
    const pay = $('paymentMethod').value.trim();
    const note = $('customerNote').value.trim();
    const msg = [`Olá! Gostaria de fazer um pedido na ${state.config.store_name || 'loja'}:`, '', ...lines, '', `Total: ${fmtMoney(total)}`];
    if(name) msg.push(`Nome: ${name}`);
    if(pay) msg.push(`Pagamento: ${pay}`);
    if(note) msg.push(`Observação: ${note}`);
    msg.push('', 'Pode confirmar disponibilidade e prazo, por favor?');
    const url = `https://wa.me/${number}?text=${encodeURIComponent(msg.join('\n'))}`;
    window.open(url, '_blank');
  }

  function bind(){
    $('btnCart').addEventListener('click', openCart);
    $('btnCloseCart').addEventListener('click', closeCart);
    $('btnCheckout').addEventListener('click', checkout);
    const adminLink = $('adminLink');
    if (adminLink) {
      adminLink.addEventListener('click', (e) => {
        e.preventDefault();
        const pass = window.prompt('Digite a senha do administrador:');
        if (pass === null) return;
        if (pass === 'Esterloja@') {
          window.location.href = './admin.html';
        } else {
          toast('Senha incorreta.', 'error');
        }
      });
    }
    $('productGrid').addEventListener('click', e=>{ const b=e.target.closest('[data-add]'); if(b) addToCart(b.getAttribute('data-add')); });
    $('cartItems').addEventListener('click', e=>{ const incB=e.target.closest('[data-inc]'); const decB=e.target.closest('[data-dec]'); const remB=e.target.closest('[data-remove]'); if(incB) inc(incB.getAttribute('data-inc')); else if(decB) dec(decB.getAttribute('data-dec')); else if(remB) rem(remB.getAttribute('data-remove')); });
    $('catalogFilters').addEventListener('click', e=>{ const b=e.target.closest('[data-filter]'); if(!b) return; state.selectedCatalog = b.getAttribute('data-filter')||''; renderFilters(); renderProducts(); });
  }

  async function init(){
    bind();
    try { await loadData(); applyConfig(); renderFilters(); renderProducts(); renderCart(); }
    catch(e){ console.error(e); $('productGrid').innerHTML = '<div class="empty-state">Erro ao carregar os dados. Confira os arquivos em <code>data/</code>.</div>'; }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
