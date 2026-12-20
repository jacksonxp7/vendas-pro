// Aba Config: robô, lojas, links base, dados de exemplo e sair.
import { estado, colRef, docRef } from "./dados.js?v=10";
import { esc, LOJAS } from "./utils.js?v=10";
import { sair } from "./auth.js";
import { setDoc, getDocs, writeBatch, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";

let msg = "";

async function carregarExemplo() {
  const agora = Date.now();
  const dia = 86400000;
  const batch = writeBatch(db);
  const produtos = [
    ["Ventilador de Mesa 40cm Turbo", "Shopee", 149.9, "whatsapp"],
    ["Garrafa Térmica Inox 1L", "Amazon", 59.9, "instagram"],
    ["Mochila Escolar Impermeável", "Mercado Livre", 89.9, "facebook"],
    ["Protetor Solar FPS 60 200ml", "Shopee", 39.9, "whatsapp"]
  ];
  const postIds = produtos.map(([produto, loja, preco, canal], i) => {
    const ref = docRef("posts", crypto.randomUUID());
    batch.set(ref, {
      produto, loja, preco, canal, exemplo: true,
      linkAfiliado: "https://exemplo.invalid/produto",
      linkRastreavel: `https://vendaspro.exemplo/r/${ref.id}`,
      legenda: `🔥 ${produto}\n💰 Por apenas R$ ${preco.toFixed(2).replace(".", ",")} na ${loja}!\n#oferta #publicidade`,
      status: i < 3 ? "postado" : "pronto",
      criado_em: new Date(agora - i * dia),
      postado_em: i < 3 ? new Date(agora - i * dia) : null
    });
    return { id: ref.id, produto, canal };
  });
  // Cliques espalhados nos últimos 7 dias
  const qtds = [14, 9, 21, 6, 17, 25, 11];
  qtds.forEach((qtd, d) => {
    for (let i = 0; i < qtd; i++) {
      const p = postIds[i % postIds.length];
      batch.set(docRef("clicks", crypto.randomUUID()), {
        postId: p.id, produto: p.produto, canal: p.canal, exemplo: true,
        criado_em: new Date(agora - d * dia - i * 3600000)
      });
    }
  });
  const vendas = [
    ["Ventilador de Mesa 40cm Turbo", "Shopee", 149.9, 11.99, 0],
    ["Garrafa Térmica Inox 1L", "Amazon", 59.9, 3.59, 1],
    ["Ventilador de Mesa 40cm Turbo", "Shopee", 149.9, 11.99, 2],
    ["Protetor Solar FPS 60 200ml", "Shopee", 79.8, 6.38, 4]
  ];
  vendas.forEach(([produto, loja, valor, comissao, d]) => {
    batch.set(docRef("sales", crypto.randomUUID()), {
      produto, loja, valor, comissao, qtd: 1, exemplo: true,
      data: new Date(agora - d * dia), origem: "manual",
      criado_em: new Date(agora - d * dia)
    });
  });
  await batch.commit();
}

async function apagarExemplo() {
  const batch = writeBatch(db);
  for (const nome of ["posts", "clicks", "sales"]) {
    const snap = await getDocs(colRef(nome));
    snap.docs.filter((d) => d.data().exemplo).forEach((d) => batch.delete(d.ref));
  }
  await batch.commit();
}

export function renderConfigs(el) {
  const s = estado.settings;
  const temExemplo = estado.temCliqueExemplo || [...estado.posts, ...estado.sales].some((x) => x.exemplo);

  el.innerHTML = `
    <h2 class="aba-titulo">Configurações</h2>
    <p class="aba-sub">${esc(estado.nome || "")} ${estado.email ? "• " + esc(estado.email) : ""}</p>

    <div class="card">
      <div class="secao-titulo">🤖 Robô de posts <span class="tag">pacote diário 08:20</span></div>
      <label>Posts por dia</label>
      <input id="cfg-posts-dia" type="number" min="1" max="20" value="${s.postsPorDia || 3}">
      <label>Horário da postagem</label>
      <input id="cfg-horario" type="time" value="${esc(s.horarioPostagem || "09:00")}">
      <label>Lojas ativas</label>
      ${LOJAS.map((l) => `
        <label class="check-linha"><input type="checkbox" class="cfg-loja" value="${l}" ${(s.lojasAtivas || []).includes(l) ? "checked" : ""}> ${l}</label>`).join("")}
    </div>

    <div class="card">
      <div class="secao-titulo">🔗 Meus links de afiliado (base)</div>
      ${LOJAS.map((l) => `
        <label>${l}</label>
        <input class="cfg-link" data-loja="${l}" type="url" placeholder="Seu link/página de afiliado ${l}"
          value="${esc((s.linksBase || {})[l] || "")}">`).join("")}
      <p id="cfg-status" class="status-msg ${msg ? "ok" : ""}">${esc(msg)}</p>
      <button type="button" id="btn-salvar-cfg" class="btn-principal">Salvar configurações</button>
    </div>

    <div class="card">
      <div class="secao-titulo">🧪 Dados de exemplo</div>
      <p class="aba-sub">Carrega posts, cliques e vendas fictícios pra você ver o painel funcionando. Dá pra apagar depois.</p>
      ${temExemplo
        ? `<button type="button" id="btn-apagar-exemplo" class="btn-secundario">Apagar dados de exemplo</button>`
        : `<button type="button" id="btn-exemplo" class="btn-secundario">Carregar dados de exemplo</button>`}
    </div>

    <div class="card">
      <button type="button" id="btn-sair" class="btn-secundario perigo">Sair da conta</button>
      <p class="versao-app">Mega Promos v2.0</p>
    </div>`;

  el.querySelector("#btn-salvar-cfg").addEventListener("click", async () => {
    const linksBase = {};
    el.querySelectorAll(".cfg-link").forEach((i) => { linksBase[i.dataset.loja] = i.value.trim(); });
    await setDoc(docRef("settings", "geral"), {
      postsPorDia: Math.max(1, parseInt(el.querySelector("#cfg-posts-dia").value, 10) || 3),
      horarioPostagem: el.querySelector("#cfg-horario").value || "09:00",
      lojasAtivas: [...el.querySelectorAll(".cfg-loja:checked")].map((c) => c.value),
      linksBase,
      atualizado_em: serverTimestamp()
    }, { merge: true });
    msg = "✓ Configurações salvas.";
    renderConfigs(el);
  });

  const btnEx = el.querySelector("#btn-exemplo");
  if (btnEx) btnEx.addEventListener("click", async () => { btnEx.disabled = true; await carregarExemplo(); });
  const btnAp = el.querySelector("#btn-apagar-exemplo");
  if (btnAp) btnAp.addEventListener("click", async () => { btnAp.disabled = true; await apagarExemplo(); });

  el.querySelector("#btn-sair").addEventListener("click", () => sair());
}
