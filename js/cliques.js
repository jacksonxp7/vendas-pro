// Aba Cliques: KPIs (hoje/semana/total), por canal, por produto,
// recentes e registro manual (teste).
import { estado, colRef } from "./dados.js";
import {
  esc, paraData, fmtData, nomeCanal, vazioHtml, mesmoDia, tempoRelativo, imagemPost
} from "./utils.js";
import { addDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";

export function renderCliques(el) {
  const hoje = new Date();
  const inicioSemana = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 6);
  const cliquesHoje = estado.clicks.filter((c) => mesmoDia(paraData(c.criado_em), hoje)).length;
  const cliquesSemana = estado.clicks.filter((c) => {
    const d = paraData(c.criado_em);
    return d && d >= inicioSemana;
  }).length;
  const postsClicados = new Set(estado.clicks.map((c) => c.produto || "")).size;

  // Por canal: todos os canais que aparecem nos dados (facebook, whatsapp, teste…)
  const contagemCanal = {};
  estado.clicks.forEach((c) => { const k = c.canal || "link"; contagemCanal[k] = (contagemCanal[k] || 0) + 1; });
  const canais = Object.entries(contagemCanal).sort((a, b) => b[1] - a[1]);
  const maxCanal = Math.max(1, ...canais.map(([, q]) => q));

  const porProduto = {};
  estado.clicks.forEach((c) => { const k = c.produto || "—"; porProduto[k] = (porProduto[k] || 0) + 1; });
  const produtos = Object.entries(porProduto).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const maxProduto = Math.max(1, ...produtos.map(([, q]) => q));

  const recentes = estado.clicks.slice(0, 30).map((c) => {
    const post = estado.posts.find((p) => p.produto === c.produto);
    return `
    <div class="linha-item">
      <img class="miniatura" src="${esc(imagemPost(post))}" alt="" loading="lazy"
           onerror="this.onerror=null;this.src='logo.png'">
      <span class="linha-nome"><strong>${esc(c.produto || "—")}</strong><br>
        <small>${tempoRelativo(paraData(c.criado_em), hoje)} • ${fmtData(paraData(c.criado_em))}${c.exemplo ? " • exemplo" : ""}${c.manual ? " • manual" : ""}</small></span>
      <span class="badge canal-${esc(c.canal || "")}">${esc(nomeCanal(c.canal))}</span>
    </div>`;
  }).join("");

  el.innerHTML = `
    <h2 class="aba-titulo">Cliques</h2>
    <p class="aba-sub">Cliques nos links rastreados das suas ofertas, em tempo real.</p>

    <div class="hero">
      <div class="hero-rotulo">👆 Cliques hoje</div>
      <div class="hero-valor">${cliquesHoje}</div>
      <div class="hero-sub">${cliquesSemana} nos últimos 7 dias • ${estado.clicks.length} no total</div>
      <div class="hero-linha">
        <div class="hero-mini"><span class="valor">${estado.clicks.length}</span><span class="rotulo">total</span></div>
        <div class="hero-mini"><span class="valor">${cliquesSemana}</span><span class="rotulo">7 dias</span></div>
        <div class="hero-mini"><span class="valor">${postsClicados}</span><span class="rotulo">produtos clicados</span></div>
      </div>
    </div>

    <div class="card"><div class="secao-titulo">📡 Por canal</div>
      ${canais.length ? canais.map(([canal, qtd]) => `
        <div class="barra-linha">
          <span class="barra-nome">${esc(nomeCanal(canal))}</span>
          <span class="barra-trilho"><span class="barra-preenchida" style="width:${Math.round((qtd / maxCanal) * 100)}%"></span></span>
          <strong>${qtd}</strong>
        </div>`).join("")
        : vazioHtml("Nenhum clique ainda", "Os cliques nos links das ofertas aparecem aqui automaticamente.")}
    </div>

    <div class="card"><div class="secao-titulo">🔥 Por produto</div>
      ${produtos.length ? produtos.map(([nome, qtd]) => `
        <div class="barra-linha">
          <span class="barra-nome" style="width:38%">${esc(nome)}</span>
          <span class="barra-trilho"><span class="barra-preenchida" style="width:${Math.round((qtd / maxProduto) * 100)}%"></span></span>
          <strong>${qtd}</strong>
        </div>`).join("")
        : vazioHtml("Nenhum clique ainda", "Compartilhe as ofertas e acompanhe aqui o que mais chama atenção.")}
    </div>

    <div class="card"><div class="secao-titulo">🕐 Recentes <span class="tag">últimos ${Math.min(30, estado.clicks.length)}</span></div>
      ${recentes || vazioHtml("Sem cliques recentes", "Nada por aqui ainda.")}
    </div>

    <div class="card">
      <div class="secao-titulo">🧪 Registrar clique manual (teste)</div>
      <p class="aba-sub">Pra testar o painel sem precisar clicar no link de verdade.</p>
      <label>Post</label>
      <select id="clique-post">
        ${estado.posts.length
          ? estado.posts.map((p) => `<option value="${p.id}">${esc(p.produto)} (${esc(nomeCanal(p.canal))})</option>`).join("")
          : `<option value="">Nenhum post cadastrado</option>`}
      </select>
      <button type="button" id="btn-clique-manual" class="btn-principal" ${estado.posts.length ? "" : "disabled"}>Registrar clique</button>
    </div>`;

  const btn = el.querySelector("#btn-clique-manual");
  if (btn) btn.addEventListener("click", async () => {
    const post = estado.posts.find((p) => p.id === el.querySelector("#clique-post").value);
    if (!post) return;
    await addDoc(colRef("clicks"), {
      postId: post.id, produto: post.produto, canal: post.canal,
      manual: true, criado_em: serverTimestamp()
    });
  });
}
