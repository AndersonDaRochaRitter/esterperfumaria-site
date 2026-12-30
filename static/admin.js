(() => {
  const $ = (id) => document.getElementById(id);
  const fmtMoney = (cents) => (Number(cents || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const state = { config: {}, products: [] };

  function toast(msg, kind='ok'){ const t=$('toast'); t.textContent=msg; t.className='toast show'+(kind==='error'?' error':''); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.remove('show'),3200); }
  function uid(){ return 'p_' + Date.now().toString(16) + Math.random().toString(16).slice(2,8); }
  function parsePrice(v){
    let s = String(v ?? '').trim().replace('R$','').replace(/\s/g,'');
    if(!s) return NaN;
    if(s.includes(',') && s.includes('.')){ if(s.lastIndexOf(',') > s.lastIndexOf('.')) s=s.replace(/\./g,'').replace(',','.'); else s=s.replace(/,/g,''); }
    else if(s.includes(',')) s=s.replace(',','.');
    if(!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
    return Math.round(parseFloat(s)*100);
  }
  function imgUrl(image){ if(!image) return ''; if(/^https?:\/\//i.test(image)||image.startsWith('data:')||image.startsWith('./')||image.startsWith('/')) return image; return './uploads/' + image.replace(/^\/+/, ''); }
  function logoUrl(){ const l=state.config.store_logo||''; if(!l) return ''; if(/^https?:\/\//i.test(l)||l.startsWith('data:')||l.startsWith('./')||l.startsWith('/')) return l; return './uploads/' + l.replace(/^\/+/, ''); }
  function hexToSoft(hex){ try{ const h=hex.replace('#',''); if(h.length!==6) return '#e8f3ec'; const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16); const mix=c=>Math.round(c+(255-c)*0.86); return `rgb(${mix(r)},${mix(g)},${mix(b)})`; }catch{return '#e8f3ec';} }

  // ---------------- GitHub publish (saves to repo -> GitHub Pages updates domain)
  const GH_KEY = 'loja_gh_settings';
  function ghSettings(){ try { return JSON.parse(localStorage.getItem(GH_KEY)||'{}'); } catch { return {}; } }
  function saveGhSettings(s){ localStorage.setItem(GH_KEY, JSON.stringify(s)); }
  function loadGhForm(){
    const s = ghSettings();
    if($('ghOwner')) $('ghOwner').value = s.owner || '';
    if($('ghRepo')) $('ghRepo').value = s.repo || '';
    if($('ghBranch')) $('ghBranch').value = s.branch || 'main';
    if($('ghToken')) $('ghToken').value = s.token || '';
  }
  function readGhForm(save=true){
    const s = { owner: ($('ghOwner').value||'').trim(), repo: ($('ghRepo').value||'').trim(), branch: ($('ghBranch').value||'').trim() || 'main', token: ($('ghToken').value||'').trim() };
    if(save) saveGhSettings(s);
    return s;
  }
  function ghHeaders(token){ return { 'Accept':'application/vnd.github+json', 'Authorization': `Bearer ${token}`, 'X-GitHub-Api-Version':'2022-11-28' }; }
  async function ghGetSha(owner, repo, path, branch, token){
    const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`;
    const res = await fetch(url, { headers: ghHeaders(token) });
    if(res.status === 404) return null;
    const data = await res.json().catch(()=>({}));
    if(!res.ok) throw new Error(data.message || 'Erro ao consultar arquivo no GitHub.');
    return data.sha || null;
  }
  function toBase64Utf8(str){ return btoa(unescape(encodeURIComponent(str))); }
  function fileToBase64(file){ return new Promise((resolve,reject)=>{ const r=new FileReader(); r.onload=()=>{ const s=String(r.result||''); resolve(s.split(',')[1]||''); }; r.onerror=()=>reject(new Error('Falha ao ler arquivo.')); r.readAsDataURL(file); }); }
  async function ghPutFile({owner,repo,branch,token,path,contentBase64,message}){
    const sha = await ghGetSha(owner, repo, path, branch, token);
    const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
    const body = { message, content: contentBase64, branch };
    if(sha) body.sha = sha;
    const res = await fetch(url, { method:'PUT', headers: { ...ghHeaders(token), 'Content-Type':'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(()=>({}));
    if(!res.ok) throw new Error(data.message || 'Erro ao salvar no GitHub.');
    return data;
  }
  function ensureGh(s){ if(!s.owner||!s.repo||!s.branch||!s.token) throw new Error('Preencha owner, repo, branch e token do GitHub.'); }

  async function publishJson(path, obj, message){
    const s = readGhForm(true); ensureGh(s);
    await ghPutFile({ ...s, path, contentBase64: toBase64Utf8(JSON.stringify(obj, null, 2)), message });
  }
  async function publishConfigToGitHub(){
    try { saveConfig(); await publishJson('data/config.json', state.config, 'Atualiza config da loja'); toast('config.json salvo no GitHub. O site vai atualizar.'); }
    catch(e){ toast(e.message, 'error'); }
  }
  async function publishProductsToGitHub(){
    try { await publishJson('data/products.json', state.products, 'Atualiza produtos da loja'); toast('products.json salvo no GitHub. O site vai atualizar.'); }
    catch(e){ toast(e.message, 'error'); }
  }
  async function publishBothToGitHub(){
    try {
      saveConfig();
      const s = readGhForm(true); ensureGh(s);
      await ghPutFile({ ...s, path:'data/config.json', contentBase64: toBase64Utf8(JSON.stringify(state.config, null, 2)), message:'Atualiza config da loja' });
      await ghPutFile({ ...s, path:'data/products.json', contentBase64: toBase64Utf8(JSON.stringify(state.products, null, 2)), message:'Atualiza produtos da loja' });
      toast('Config e produtos salvos no GitHub. O site vai atualizar.');
    } catch(e){ toast(e.message, 'error'); }
  }

  async function uploadImageToGitHub(file, targetName){
    const s = readGhForm(true); ensureGh(s);
    if(!file) throw new Error('Selecione um arquivo.');
    const safe = (targetName || file.name || 'imagem').toLowerCase().replace(/[^a-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'') || 'imagem';
    const path = `uploads/${safe}`;
    const contentBase64 = await fileToBase64(file);
    await ghPutFile({ ...s, path, contentBase64, message: `Atualiza imagem ${safe}` });
    return { path, name: safe, url: `./uploads/${safe}` };
  }

  async function uploadLogoToGitHub(file){
    try {
      if(!file) return;
      saveConfig();
      const ext = (file.name.match(/\.[a-zA-Z0-9]+$/)||[''])[0].toLowerCase() || '.png';
      const name = `logo${ext}`;
      const up = await uploadImageToGitHub(file, name);
      $('cfgLogo').value = up.name;
      state.config.store_logo = up.name;
      applyConfig();
      await publishJson('data/config.json', state.config, 'Atualiza logo da loja');
      toast('Logo enviada ao GitHub e config atualizada.');
    } catch(e){ toast(e.message, 'error'); }
    finally { const inp=$('logoFile'); if(inp) inp.value=''; }
  }

  async function uploadProductImageToGitHub(file){
    try {
      if(!file) return;
      const base = (file.name || 'produto').replace(/\.[^.]+$/,'');
      const ext = (file.name.match(/\.[a-zA-Z0-9]+$/)||[''])[0].toLowerCase() || '.png';
      const name = `${base}-${Date.now().toString(16)}${ext}`.toLowerCase().replace(/[^a-z0-9._-]+/g,'-');
      const up = await uploadImageToGitHub(file, name);
      $('pImage').value = up.name;
      toast('Imagem enviada ao GitHub. Agora salve o produto e publique os produtos.');
    } catch(e){ toast(e.message, 'error'); }
    finally { const inp=$('pImageFile'); if(inp) inp.value=''; }
  }

  function applyConfig(){
    const c = state.config;
    const name = c.store_name || 'Minha Loja';
    $('storeName').textContent = name;
    document.title = 'Admin - ' + name;
    const mark = $('brandMark');
    const lu = logoUrl();
    if(lu){ mark.classList.add('has-image'); mark.innerHTML=''; const img=document.createElement('img'); img.src=lu; img.alt='Logo'; img.onerror=()=>{ mark.classList.remove('has-image'); mark.textContent=(name||'L').trim().charAt(0).toUpperCase()||'L'; }; mark.appendChild(img); }
    else { mark.classList.remove('has-image'); mark.textContent=(name||'L').trim().charAt(0).toUpperCase()||'L'; }
    const accent = c.accent_color || '#2f8f5b';
    document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.style.setProperty('--accent-2', accent);
    document.documentElement.style.setProperty('--accent-soft', hexToSoft(accent));
    $('cfgName').value = c.store_name || '';
    $('cfgSubtitle').value = c.store_subtitle || '';
    $('cfgWhats').value = c.whatsapp_number || '';
    $('cfgColor').value = /^#[0-9a-fA-F]{6}$/.test(c.accent_color||'') ? c.accent_color : '#2f8f5b';
    $('cfgLogo').value = c.store_logo || '';
    const lp = $('logoPreview');
    if(lp){ const u = logoUrl(); if(u){ lp.src = u; lp.classList.remove('ph'); } else { lp.removeAttribute('src'); lp.classList.add('ph'); } }
  }

  function normalizeProduct(p){
    return { id: String(p.id || uid()), name: String(p.name || ''), description: String(p.description || ''), price_cents: Number(p.price_cents || 0), image: String(p.image || ''), active: p.active !== false, sort_order: Number(p.sort_order || 0), catalog: String(p.catalog || p.category || '').trim() };
  }

  function getCategories(){
    const fromProducts = state.products.map(p => String(p.catalog || '').trim()).filter(Boolean);
    const fromState = Array.isArray(state.categories) ? state.categories.map(c => String(c || '').trim()).filter(Boolean) : [];
    const all = [...fromState, ...fromProducts];
    const seen = new Set();
    const out = [];
    for (const c of all) {
      const key = c.toLowerCase();
      if (!seen.has(key)) { seen.add(key); out.push(c); }
    }
    out.sort((a,b)=>a.localeCompare(b, 'pt-BR'));
    return out;
  }

  function renderCategoryOptions(selected){
    const sel = $('pCatalog');
    if(!sel) return;
    const cats = getCategories();
    const current = String(selected ?? sel.value ?? '').trim();
    const opts = ['<option value="">Sem categoria</option>'];
    for (const c of cats) opts.push(`<option value="${esc(c)}">${esc(c)}</option>`);
    if (current && !cats.some(c => c.toLowerCase() === current.toLowerCase())) {
      opts.push(`<option value="${esc(current)}">${esc(current)} (atual)</option>`);
    }
    sel.innerHTML = opts.join('');
    sel.value = current;
  }

  function renderCategories(){
    const list = $('categoryList');
    if(!list) return;
    const cats = getCategories();
    if(!cats.length){ list.innerHTML = '<div class="empty-state small">Nenhuma categoria criada.</div>'; return; }
    list.innerHTML = cats.map(c => {
      const count = state.products.filter(p => String(p.catalog||'').trim().toLowerCase() === c.toLowerCase()).length;
      return `<div class="item" style="grid-template-columns:1fr auto;">
        <div>
          <div class="name">${esc(c)}</div>
          <div class="meta">${count} produto(s)</div>
        </div>
        <div class="actions">
          <button class="btn danger small" data-del-cat="${esc(c)}">Excluir</button>
        </div>
      </div>`;
    }).join('');
  }

  function addCategory(){
    const inp = $('catName');
    const name = String(inp?.value || '').trim();
    if(!name){ toast('Informe o nome da categoria.', 'error'); return; }
    const cats = getCategories();
    if (cats.some(c => c.toLowerCase() === name.toLowerCase())) { toast('Essa categoria já existe.', 'error'); return; }
    state.categories = [...cats, name];
    inp.value = '';
    renderCategoryOptions($('pCatalog')?.value || '');
    renderCategories();
    toast('Categoria adicionada. Ao salvar um produto com ela, publique os produtos.');
  }

  function deleteCategory(name){
    const cat = String(name||'').trim();
    if(!cat) return;
    if(!confirm(`Excluir a categoria "${cat}"? Os produtos v?o ficar sem categoria.`)) return;
    state.products = state.products.map(p => (String(p.catalog||'').trim().toLowerCase() === cat.toLowerCase() ? { ...p, catalog: '' } : p));
    state.categories = getCategories().filter(c => c.toLowerCase() !== cat.toLowerCase());
    renderCategoryOptions($('pCatalog')?.value || '');
    renderCategories();
    renderProducts();
    toast('Categoria removida. Publique os produtos para salvar no site.');
  }

  function renderProducts(){
    const list = $('productsList');
    const items = [...state.products].sort((a,b)=>(a.sort_order-b.sort_order)||a.name.localeCompare(b.name));
    if(!items.length){ list.innerHTML = '<div class="empty-state small">Nenhum produto.</div>'; return; }
    list.innerHTML = items.map(p=>{
      const u = imgUrl(p.image);
      const thumb = u ? `<img class="thumb" src="${esc(u)}" alt="">` : `<div class="thumb ph">sem foto</div>`;
      const pill = p.active ? '<span class="pill on">ativo</span>' : '<span class="pill off">inativo</span>';
      return `<div class="item">${thumb}<div><div class="name">${esc(p.name)} ${pill}</div><div class="meta">${esc(fmtMoney(p.price_cents))} ? ${esc(p.catalog||'Sem categoria')}${p.image?` ? ${esc(p.image)}`:''}</div></div><div class="actions"><button class="btn ghost small" data-edit="${esc(p.id)}">Editar</button><button class="btn danger small" data-del="${esc(p.id)}">Excluir</button></div></div>`;
    }).join('');
  }

  function clearProduct(){
    $('pId').value=''; $('pName').value=''; $('pPrice').value=''; $('pOrder').value='0'; $('pImage').value=''; $('pDesc').value=''; $('pActive').checked=true;
    renderCategoryOptions('');
    const sel = $('pCatalog'); if(sel) sel.value='';
  }
  function editProduct(id){
    const p = state.products.find(x=>x.id===id); if(!p) return;
    $('pId').value=p.id; $('pName').value=p.name; $('pPrice').value=(p.price_cents/100).toFixed(2).replace('.',',');
    renderCategoryOptions(p.catalog||'');
    $('pOrder').value=p.sort_order||0; $('pImage').value=p.image||''; $('pDesc').value=p.description||''; $('pActive').checked=!!p.active;
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function saveProduct(){
    const id = $('pId').value.trim() || uid();
    const name = $('pName').value.trim();
    const cents = parsePrice($('pPrice').value);
    const catalog = $('pCatalog') ? $('pCatalog').value.trim() : '';
    if(!name){ toast('Informe o nome do produto.','error'); return; }
    if(Number.isNaN(cents)){ toast('Pre?o inv?lido. Use 49,90.','error'); return; }
    const prod = { id, name, description:$('pDesc').value.trim(), price_cents:cents, image:$('pImage').value.trim(), active:$('pActive').checked, sort_order:Number($('pOrder').value||0), catalog };
    const idx = state.products.findIndex(x=>x.id===id);
    if(idx>=0) state.products[idx]=prod; else state.products.push(prod);
    state.categories = getCategories();
    clearProduct(); renderCategoryOptions(''); renderCategories(); renderProducts(); toast('Produto salvo. Publique os produtos no GitHub.');
  }
  function delProduct(id){ const p=state.products.find(x=>x.id===id); if(!p) return; if(!confirm(`Excluir "${p.name}"?`)) return; state.products = state.products.filter(x=>x.id!==id); renderProducts(); renderCategories(); toast('Produto removido. Publique os produtos no GitHub.'); }

  function saveConfig(){
    state.config.store_name = $('cfgName').value.trim() || 'Minha Loja';
    state.config.store_subtitle = $('cfgSubtitle').value.trim();
    state.config.whatsapp_number = $('cfgWhats').value.replace(/\D/g,'');
    state.config.accent_color = $('cfgColor').value || '#2f8f5b';
    state.config.store_logo = $('cfgLogo').value.trim();
    applyConfig();
  }
  function download(filename, obj){ const blob = new Blob([JSON.stringify(obj, null, 2)], {type:'application/json'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 1000); }
  function importJson(file, cb){ if(!file) return; const r = new FileReader(); r.onload = () => { try { cb(JSON.parse(r.result)); } catch(e){ toast('JSON inválido.', 'error'); } }; r.readAsText(file); }
  async function load(){
    try {
      const [cfg, prods] = await Promise.all([
        fetch('./data/config.json', {cache:'no-store'}).then(r=>r.json()),
        fetch('./data/products.json', {cache:'no-store'}).then(r=>r.json()),
      ]);
      state.config = cfg || {}; state.products = (Array.isArray(prods)?prods:[]).map(normalizeProduct);
      state.categories = getCategories();
    } catch(e) { console.warn(e); state.config = {store_name:'Minha Loja', store_subtitle:'', whatsapp_number:'', accent_color:'#2f8f5b', store_logo:''}; state.products=[]; state.categories=[]; }
    applyConfig(); renderCategoryOptions(''); renderCategories(); renderProducts(); loadGhForm();
  }

  function bind(){
    $('btnSaveConfig').addEventListener('click', ()=>{ saveConfig(); toast('Configura??o aplicada.'); });
    $('btnDownloadConfig').addEventListener('click', ()=>{ saveConfig(); download('config.json', state.config); });
    $('btnSaveProduct').addEventListener('click', saveProduct);
    $('btnClearProduct').addEventListener('click', clearProduct);
    $('btnAddCategory').addEventListener('click', addCategory);
    const catName = $('catName');
    if (catName) catName.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); addCategory(); } });
    const catList = $('categoryList');
    if (catList) catList.addEventListener('click', (e)=>{ const del=e.target.closest('[data-del-cat]'); if(del) deleteCategory(del.getAttribute('data-del-cat')); });
    $('productsList').addEventListener('click', (e)=>{ const ed=e.target.closest('[data-edit]'); const del=e.target.closest('[data-del]'); if(ed) editProduct(ed.getAttribute('data-edit')); if(del) delProduct(del.getAttribute('data-del')); });
    $('importConfig').addEventListener('change', (e)=> importJson(e.target.files[0], (obj)=>{ state.config = obj||{}; applyConfig(); toast('config.json importado.'); e.target.value=''; }));
    $('importProducts').addEventListener('change', (e)=> importJson(e.target.files[0], (obj)=>{ state.products = (Array.isArray(obj)?obj:[]).map(normalizeProduct); state.categories = getCategories(); renderCategoryOptions($('pCatalog')?.value||''); renderCategories(); renderProducts(); toast('products.json importado.'); e.target.value=''; }));

    // GitHub
    $('btnSaveGh').addEventListener('click', ()=>{ readGhForm(true); toast('Configura??o do GitHub salva neste navegador.'); });
    $('btnPublishConfig').addEventListener('click', publishConfigToGitHub);
    $('btnPublishProducts').addEventListener('click', publishProductsToGitHub);
    $('btnPublishAll').addEventListener('click', publishBothToGitHub);
    $('logoFile').addEventListener('change', (e)=> uploadLogoToGitHub(e.target.files[0]));
    $('pImageFile').addEventListener('change', (e)=> uploadProductImageToGitHub(e.target.files[0]));
  }
  bind(); load();
})();
