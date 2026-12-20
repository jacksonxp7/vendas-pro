// Aba Posts: ofertas do robô (posts_publicos) + posts manuais do usuário,
// com foto do produto, busca, filtro por status e ações de copiar/abrir.
import { estado, colRef, docRef } from "./dados.js?v=10";
import {
  esc, moeda, parseNumero, paraData, fmtData, copiarTexto, nomeCanal,
  LOJAS, CANAIS, vazioHtml, imagemPost, linkPost, tempoRelativo, fmtNumero, skeletonHtml
} from "./utils.js?v=10";
import { addDoc, updateDoc, deleteDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { montarFormularioBusca } from "./buscar.js?v=10";

let filtro = "todos"; // todos | pronto | postado
let busca = "";
let excluirPendente = null;

function gerarLegenda(p) {
  const link = linkPost(p);
  const de = Number(p.preco_de) > Number(p.preco)
    ? `\n❌ De ${moeda(p.preco_de)}` : "";
  return `🔥 ${p.produto}${de}\n💰 Por apenas ${moeda(p.preco)} na ${p.loja}!` +
    (link ? `\n👉 Garanta o seu: ${link}` : "") +
    `\n\n#oferta #promocao #publicidade`;
}

function desconto(p) {
  const de = Number(p.preco_de), por = Number(p.preco);
  if (!de || !por || de <= por) return 0;
  return Math.round((1 - por / de) * 100);
}

export function renderPosts(el) {
  // Cliques reais por produto (teste/robô já filtrados em dados.js).
  const cliquesPorProduto = {};
  estado.clicks.forEach((c) => {
    const k = c.produto || "";
    cliquesPorProduto[k] = (cliquesPorProduto[k] || 0) + 1;
  });
  const termo = busca.trim().toLowerCase();
  const lista = estado.posts.filter((p) =>
    (filtro === "todos" || p.status === filtro) &&
    (!termo || String(p.produto || "").toLowerCase().includes(termo) ||
      String(p.loja || "").toLowerCase().includes(termo)));

  const itens = lista.map((p) => {
    const link = linkPost(p);
    const off = desconto(p);
    const postado = p.status === "postado";
    return `
    <div class="card post-card">
      <div class="post-foto-wrap">
        <img class="post-foto" src="${esc(imagemPost(p))}" alt="${esc(p.produto)}" loading="lazy"
             onerror="this.onerror=null;this.src='logo.png'">
        <span class="badge badge-status ${postado ? "ok" : "alerta"}">${postado ? "✓ postado" : "pronto"}</span>
        ${off ? `<span class="badge-desconto">-${off}%</span>` : ""}
      </div>
      <div class="post-corpo">
        <div class="post-nome">${esc(p.produto)}</div>
        <div class="post-precos">
          <span class="post-preco">${moeda(p.preco)}</span>
          ${Number(p.preco_de) > Number(p.preco) ? `<span class="post-preco-de">${moeda(p.preco_de)}</span>` : ""}
        </div>
        <div class="post-meta">
          <span class="badge rosa">${esc(p.loja || "Loja")}</span>
          <span class="badge canal-${esc(p.canal || "")}">${esc(nomeCanal(p.canal))}</span>
          ${p.exemplo ? `<span class="badge">exemplo</span>` : ""}
          ${cliquesPorProduto[p.produto] ? `<span class="badge cliques-reais">👆 ${fmtNumero(cliquesPorProduto[p.produto])} clique${cliquesPorProduto[p.produto] > 1 ? "s" : ""} real${cliquesPorProduto[p.produto] > 1 ? "is" : ""}</span>` : ""}
          <span class="quando" title="${fmtData(paraData(p.criado_em))}">${tempoRelativo(paraData(p.criado_em))}</span>
        </div>
        ${link ? `<p class="post-link">${esc(link)}</p>` : ""}
        <div class="acoes">
          <button type="button" class="btn-mini primario" data-acao="copiar" data-id="${p.id}">📋 Copiar legenda</button>
          ${link ? `<a class="btn-mini rosa" href="${esc(link)}" target="_blank" rel="noopener">↗ Abrir oferta</a>
          <button type="button" class="btn-mini" data-acao="copiar-link" data-id="${p.id}">🔗 Copiar link</button>` : ""}
          ${!p.publico && !postado ? `<button type="button" class="btn-mini" data-acao="postado" data-id="${p.id}">✓ Marcar postado</button>` : ""}
          ${!p.publico ? `<button type="button" class="btn-mini perigo" data-acao="excluir" data-id="${p.id}">${excluirPendente === p.id ? "Confirmar exclusão?" : "Excluir"}</button>` : ""}
        </div>
      </div>
    </div>`;
  }).join("");

  const qtd = (s) => estado.posts.filter((p) => s === "todos" || p.status === s).length;

  el.innerHTML = `
    <div class="posts-busca-wrap"></div>

    <h2 class="aba-titulo">Posts</h2>
    <p class="aba-sub">Ofertas que o robô postou e as prontas pra publicar.</p>

    <div class="busca">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <input id="post-busca" type="search" placeholder="Buscar produto ou loja…" value="${esc(busca)}">
    </div>

    <div class="filtros">
      ${[["todos", "Todos"], ["pronto", "Prontos"], ["postado", "Postados"]].map(([v, r]) =>
        `<button type="button" class="filtro-btn ${filtro === v ? "ativo" : ""}" data-filtro="${v}">${r} (${qtd(v)})</button>`).join("")}
    </div>

    ${!estado.carregado ? skeletonHtml(2)
      : itens || vazioHtml("Nenhum post aqui",
        termo ? "Nada encontrado pra essa busca." : "Adicione um post abaixo ou aguarde o pacote do robô às 08:20.", "📣")}

    <div class="card">
      <div class="secao-titulo">➕ Novo post manual</div>
      <label>Produto</label>
      <input id="post-produto" type="text" placeholder="Nome do produto">
      <label>Loja</label>
      <select id="post-loja">${LOJAS.map((l) => `<option>${l}</option>`).join("")}</select>
      <label>Preço (R$)</label>
      <input id="post-preco" type="text" inputmode="decimal" placeholder="49,90">
      <label>Preço antigo (R$, opcional)</label>
      <input id="post-preco-de" type="text" inputmode="decimal" placeholder="99,90">
      <label>Foto do produto (URL, opcional)</label>
      <input id="post-imagem" type="url" placeholder="https://…/foto.jpg">
      <label>Link de afiliado</label>
      <input id="post-link" type="url" placeholder="Cole seu link de afiliado">
      <label>Canal</label>
      <select id="post-canal">${CANAIS.map((c) => `<option value="${c.id}">${c.nome}</option>`).join("")}</select>
      <p id="post-status" class="status-msg"></p>
      <button type="button" id="btn-novo-post" class="btn-principal">Adicionar post</button>
    </div>`;

  // Busca rápida no topo da aba Posts: mesmo formulário da aba Buscar,
  // minimizável com dois toques no cabeçalho (estado salvo).
  montarFormularioBusca(el.querySelector(".posts-busca-wrap"),
    { compacto: true, minimizavel: true });

  const campoBusca = el.querySelector("#post-busca");
  campoBusca.addEventListener("input", () => {
    busca = campoBusca.value;
    const pos = campoBusca.selectionStart;
    renderPosts(el);
    const novo = el.querySelector("#post-busca");
    novo.focus();
    try { novo.setSelectionRange(pos, pos); } catch (e) { /* type=search em alguns navegadores */ }
  });

  el.querySelectorAll("[data-filtro]").forEach((b) =>
    b.addEventListener("click", () => { filtro = b.dataset.filtro; renderPosts(el); }));

  el.querySelectorAll("[data-acao]").forEach((b) => b.addEventListener("click", async () => {
    const post = estado.posts.find((p) => p.id === b.dataset.id);
    if (!post) return;
    if (b.dataset.acao === "copiar") {
      const ok = await copiarTexto(post.legenda || gerarLegenda(post));
      b.textContent = ok ? "✓ Legenda copiada" : "Não consegui copiar";
      setTimeout(() => renderPosts(el), 1500);
    } else if (b.dataset.acao === "copiar-link") {
      const ok = await copiarTexto(linkPost(post));
      b.textContent = ok ? "✓ Link copiado" : "Não consegui copiar";
      setTimeout(() => renderPosts(el), 1500);
    } else if (b.dataset.acao === "postado") {
      await updateDoc(docRef("posts", post.id), { status: "postado", postado_em: serverTimestamp() });
    } else if (b.dataset.acao === "excluir") {
      if (excluirPendente === post.id) {
        excluirPendente = null;
        await deleteDoc(docRef("posts", post.id));
      } else { excluirPendente = post.id; renderPosts(el); }
    }
  }));

  el.querySelector("#btn-novo-post").addEventListener("click", async () => {
    const produto = el.querySelector("#post-produto").value.trim();
    const link = el.querySelector("#post-link").value.trim();
    const canal = el.querySelector("#post-canal").value;
    const st = el.querySelector("#post-status");
    if (!produto || !link) { st.textContent = "Preencha produto e link de afiliado."; st.className = "status-msg erro"; return; }
    const rastreado = "https://jacksonxp7.github.io/vendas-pro/r.html?u=" +
      encodeURIComponent(link) + "&p=" + encodeURIComponent(produto) + "&c=" + encodeURIComponent(canal);
    const novo = {
      produto,
      loja: el.querySelector("#post-loja").value,
      preco: parseNumero(el.querySelector("#post-preco").value),
      preco_de: parseNumero(el.querySelector("#post-preco-de").value),
      imagem_url: el.querySelector("#post-imagem").value.trim(),
      linkAfiliado: link,
      linkRastreavel: rastreado,
      canal,
      status: "pronto",
      criado_em: serverTimestamp()
    };
    novo.legenda = gerarLegenda(novo);
    await addDoc(colRef("posts"), novo);
  });
}
