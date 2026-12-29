# Loja (GitHub Pages) - grátis com domínio próprio

Esta versão é **100% estática** (HTML/CSS/JS) e funciona no **GitHub Pages** (gratuito), com domínio próprio.

## O que funciona
- Catálogo de produtos
- Carrinho
- Finalização no WhatsApp (abre `wa.me` com a mensagem do pedido)
- Área administrativa (`admin.html`) para editar produtos/config
- **Publicação no GitHub pelo admin** (salva `data/*.json` e imagens em `uploads/` no repositório via API do GitHub) -> o GitHub Pages atualiza o site/domínio

## Como as imagens/uploads funcionam no GitHub (grátis)
- As imagens ficam na pasta `uploads/` **dentro do repositório**.
- No `admin.html`, ao selecionar a imagem, o arquivo é enviado para `uploads/` no GitHub (commit via API) e o produto/config passa a apontar para esse arquivo.
- Depois de publicar, o GitHub Pages atualiza e o domínio mostra a imagem.

> Para usar o botão de publicar no admin, você precisa informar um **token do GitHub** (fine-grained) com permissão **Contents: Read and write** apenas para este repositório. O token fica salvo no navegador (localStorage).

## Estrutura
- `index.html` - loja (cliente)
- `admin.html` - administração
- `data/config.json` - nome/logo/whatsapp/cor
- `data/products.json` - produtos
- `uploads/` - imagens (logo/produtos) **commitadas no repo**
- `static/` - css/js
- `CNAME` - domínio personalizado (GitHub Pages)

## Publicar no GitHub Pages
1. Crie um repositório no GitHub (ex.: `esterperfumaria`) e envie estes arquivos (branch `main`).
2. No GitHub: **Settings > Pages**.
3. Em **Build and deployment**: Source = **Deploy from a branch**.
4. Branch: `main` / pasta `/ (root)` > Save.
5. O site ficará em `https://SEU_USUARIO.github.io/NOME_DO_REPO/` (ou no domínio personalizado).

## Usar domínio próprio (grátis)
1. No GitHub: **Settings > Pages > Custom domain**: `esterperfumaria.com.br` (ou `www.esterperfumaria.com.br`) e salve.
2. No DNS (Cloudflare/Registro.br):
   - `www` -> CNAME -> `SEU_USUARIO.github.io`
   - apex (`@`) -> registros A para o GitHub Pages:
     - `185.199.108.153`
     - `185.199.109.153`
     - `185.199.110.153`
     - `185.199.111.153`
   - (opcional IPv6 AAAA: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`)
3. No GitHub Pages, marque **Enforce HTTPS** quando ficar disponível.

## Fluxo de uso (depois de publicado)
1. Abra `https://SEU_DOMINIO/admin.html`
2. Preencha Owner/Repo/Branch/Token e salve
3. Envie logo/imagens (vai para `uploads/` no repo)
4. Edite produtos/config e clique em **Publicar**
5. Aguarde o GitHub Pages atualizar (normalmente segundos/minutos) e recarregue o site

## Observação
Esta versão é a indicada para hospedagem gratuita no GitHub. A versão com painel que salva automaticamente no próprio servidor (`loja-panel/` Flask + SQLite) precisa de servidor (VM/Cloudflare Tunnel).
