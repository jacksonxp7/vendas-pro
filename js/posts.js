// Aba Posts: posts gerados pelo robô (ou manuais), prontos pra publicar.
import { estado, colRef, docRef } from "./dados.js";
import { esc, moeda, parseNumero, paraData, fmtData, copiarTexto, nomeCanal, LOJAS, CANAIS, vazioHtml } from "./utils.js";
import { addDoc, updateDoc, deleteDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";

let filtro = "todos"; // todos | pronto | postado
let excluirPendente = null;

function gerarLegenda(p) {
  const link = p.linkRastreavel || p.linkAfiliado || "";
  return `🔥 ${p.produto}\n💰 Por apenas ${moeda(p.preco)} na ${p.loja}!\n👉 Garanta o seu: ${link}\n\n#oferta #promocao #publicidade`;
}

export function renderPosts(el) {
  const lista = estado.posts.filter((p) => filtro === "todos" || p.status === filtro);
  const itens = lista.map((p) => `
    <div class="card post-card">
      <div class="post-topo">
        <strong>${esc(p.produto)}</strong>
        <span class="badge ${p.status === "postado" ? "ok" : "alerta"}">${p.status === "postado" ? "postado" : "pronto"}</span>
      </div>
      <p class="post-meta">${esc(p.loja)} • ${moeda(p.preco)} • ${esc(nomeCanal(p.canal))} • ${fmtData(paraData(p.criado_em))}${p.exemplo ? " • exemplo" : ""}</p>
      ${p.linkRastreavel ? `<p class="post-link">${esc(p.linkRastreavel)}</p>` : ""}
      <div class="acoes">
        <button type="button" class="btn-mini" data-acao="copiar" data-id="${p.id}">📋 Copiar legenda</button>
        ${p.status !== "postado" ? `<button type="button" class="btn-mini primario" data-acao="postado" data-id="${p.id}">✓ Marcar postado</button>` : ""}
        <button type="button" class="btn-mini perigo" data-acao="excluir" data-id="${p.id}">${excluirPendente === p.id ? "Confirmar exclusão?" : "Excluir"}</button>
      </div>
    </div>`).join("");

  el.innerHTML = `
    <h2 class="aba-titulo">Posts</h2>
    <p class="aba-sub">Posts do robô prontos pra publicar no grupo e nas redes.</p>

    <div class="filtros">
      ${[["todos", "Todos"], ["pronto", "Prontos"], ["postado", "Postados"]].map(([v, r]) =>
        `<button type="button" class="filtro-btn ${filtro === v ? "ativo" : ""}" data-filtro="${v}">${r}</button>`).join("")}
    </div>

    ${itens || vazioHtml("Nenhum post aqui", "Adicione um post abaixo ou aguarde o robô gerar os do dia.")}

    <div class="card">
      <h3>Novo post manual</h3>
      <label>Produto</label>
      <input id="post-produto" type="text" placeholder="Nome do produto">
      <label>Loja</label>
      <select id="post-loja">${LOJAS.map((l) => `<option>${l}</option>`).join("")}</select>
      <label>Preço (R$)</label>
      <input id="post-preco" type="text" inputmode="decimal" placeholder="49,90">
      <label>Link de afiliado</label>
      <input id="post-link" type="url" placeholder="Cole seu link de afiliado">
      <label>Canal</label>
      <select id="post-canal">${CANAIS.map((c) => `<option value="${c.id}">${c.nome}</option>`).join("")}</select>
      <p id="post-status" class="status-msg"></p>
      <button type="button" id="btn-novo-post" class="btn-principal">Adicionar post</button>
    </div>`;

  el.querySelectorAll("[data-filtro]").forEach((b) =>
    b.addEventListener("click", () => { filtro = b.dataset.filtro; renderPosts(el); }));

  el.querySelectorAll("[data-acao]").forEach((b) => b.addEventListener("click", async () => {
    const post = estado.posts.find((p) => p.id === b.dataset.id);
    if (!post) return;
    if (b.dataset.acao === "copiar") {
      const ok = await copiarTexto(post.legenda || gerarLegenda(post));
      b.textContent = ok ? "✓ Legenda copiada" : "Não consegui copiar";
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
    const st = el.querySelector("#post-status");
    if (!produto || !link) { st.textContent = "Preencha produto e link de afiliado."; st.className = "status-msg erro"; return; }
    const novo = {
      produto,
      loja: el.querySelector("#post-loja").value,
      preco: parseNumero(el.querySelector("#post-preco").value),
      linkAfiliado: link,
      // Placeholder: quando o rastreador estiver no ar, vira https://SEU-DOMINIO/r/{id}
      linkRastreavel: "",
      canal: el.querySelector("#post-canal").value,
      status: "pronto",
      criado_em: serverTimestamp()
    };
    novo.legenda = gerarLegenda(novo);
    const ref = await addDoc(colRef("posts"), novo);
    await updateDoc(ref, { linkRastreavel: `https://vendaspro.exemplo/r/${ref.id}` });
  });
}
