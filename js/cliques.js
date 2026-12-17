// Aba Cliques: totais por canal/produto + registro manual (teste).
import { estado, colRef } from "./dados.js";
import { esc, paraData, fmtData, nomeCanal, CANAIS, vazioHtml } from "./utils.js";
import { addDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";

export function renderCliques(el) {
  const porCanal = CANAIS.map((c) => ({
    nome: c.nome,
    qtd: estado.clicks.filter((x) => x.canal === c.id).length
  }));
  const maxCanal = Math.max(1, ...porCanal.map((c) => c.qtd));

  const porProduto = {};
  estado.clicks.forEach((c) => { const k = c.produto || "—"; porProduto[k] = (porProduto[k] || 0) + 1; });
  const produtos = Object.entries(porProduto).sort((a, b) => b[1] - a[1]).slice(0, 10);

  const recentes = estado.clicks.slice(0, 20).map((c) => `
    <div class="linha-item">
      <span class="linha-nome">${esc(c.produto || "—")}<br><small>${esc(nomeCanal(c.canal))} • ${fmtData(paraData(c.criado_em))}${c.exemplo ? " • exemplo" : ""}</small></span>
    </div>`).join("");

  el.innerHTML = `
    <h2 class="aba-titulo">Cliques</h2>
    <p class="aba-sub">${estado.clicks.length} clique${estado.clicks.length === 1 ? "" : "s"} nos seus links até agora.</p>

    <div class="card"><h3>Por canal</h3>
      ${porCanal.map((c) => `
        <div class="barra-linha">
          <span class="barra-nome">${esc(c.nome)}</span>
          <span class="barra-trilho"><span class="barra-preenchida" style="width:${Math.round((c.qtd / maxCanal) * 100)}%"></span></span>
          <strong>${c.qtd}</strong>
        </div>`).join("")}
    </div>

    <div class="card"><h3>Por produto</h3>
      ${produtos.length ? produtos.map(([nome, qtd]) => `
        <div class="linha-item"><span class="linha-nome">${esc(nome)}</span><span class="badge">${qtd}</span></div>`).join("")
        : vazioHtml("Nenhum clique ainda", "Os cliques nos links rastreáveis aparecem aqui automaticamente.")}
    </div>

    <div class="card"><h3>Recentes</h3>
      ${recentes || vazioHtml("Sem cliques recentes", "Nada por aqui ainda.")}
    </div>

    <div class="card">
      <h3>Registrar clique manual (teste)</h3>
      <p class="aba-sub">Pra testar o painel enquanto o rastreador de links não está no ar.</p>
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
