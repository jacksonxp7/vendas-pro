// Aba Vendas: registro manual + importação CSV dos painéis de afiliado.
import { estado, colRef, docRef } from "./dados.js?v=10";
import { esc, moeda, parseNumero, paraData, fmtDia, mesmoMes, LOJAS, vazioHtml, skeletonHtml } from "./utils.js?v=10";
import { addDoc, deleteDoc, serverTimestamp, writeBatch }
  from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";

let excluirPendente = null;
let msgImport = "";

function parseDataCsv(s) {
  const t = String(s || "").trim();
  let m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  return isNaN(d) ? new Date() : d;
}

// CSV genérico: detecta separador ; ou , e colunas pelo cabeçalho.
export function parseCsvVendas(texto) {
  const linhas = texto.split(/\r?\n/).filter((l) => l.trim());
  if (linhas.length < 2) return [];
  const sep = (linhas[0].match(/;/g) || []).length >= (linhas[0].match(/,/g) || []).length ? ";" : ",";
  const cab = linhas[0].split(sep).map((c) => c.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""));
  const idx = (nomes) => cab.findIndex((c) => nomes.some((n) => c.includes(n)));
  const iProduto = idx(["produto", "item", "descricao", "nome"]);
  const iValor = idx(["valor", "preco", "total", "venda"]);
  const iComissao = idx(["comissao", "ganho", "receita"]);
  const iData = idx(["data", "dia"]);
  const iQtd = idx(["qtd", "quantidade", "unidades"]);
  const iLoja = idx(["loja", "marketplace", "plataforma"]);
  const vendas = [];
  for (const linha of linhas.slice(1)) {
    const cols = linha.split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
    const produto = iProduto >= 0 ? cols[iProduto] : cols[0];
    if (!produto) continue;
    vendas.push({
      produto,
      loja: iLoja >= 0 && cols[iLoja] ? cols[iLoja] : "Importado",
      valor: iValor >= 0 ? parseNumero(cols[iValor]) : 0,
      comissao: iComissao >= 0 ? parseNumero(cols[iComissao]) : 0,
      qtd: iQtd >= 0 ? Math.max(1, parseInt(cols[iQtd], 10) || 1) : 1,
      data: iData >= 0 ? parseDataCsv(cols[iData]) : new Date(),
      origem: "importado"
    });
  }
  return vendas;
}

export function renderVendas(el) {
  if (!estado.carregado) {
    el.innerHTML = `<h2 class="aba-titulo">Vendas</h2>
      <p class="aba-sub">Carregando suas vendas…</p>${skeletonHtml(3)}`;
    return;
  }
  const hoje = new Date();
  const doMes = estado.sales.filter((s) => mesmoMes(paraData(s.data) || paraData(s.criado_em), hoje));
  const totalMes = doMes.reduce((t, s) => t + (Number(s.valor) || 0), 0);
  const comissaoMes = doMes.reduce((t, s) => t + (Number(s.comissao) || 0), 0);
  const comissaoTotal = estado.sales.reduce((t, s) => t + (Number(s.comissao) || 0), 0);

  const itens = estado.sales.slice(0, 50).map((s) => `
    <div class="linha-item">
      <span class="linha-nome"><strong>${esc(s.produto)}</strong><br>
        <small>${esc(s.loja || "")} • ${fmtDia(paraData(s.data))} • ${s.qtd || 1} un.${s.exemplo ? " • exemplo" : ""}${s.origem === "importado" ? " • importado" : ""}</small></span>
      <span class="venda-valores">${moeda(s.valor)}<br><small class="comissao">+ ${moeda(s.comissao)}</small></span>
      <button type="button" class="btn-mini perigo" data-excluir="${s.id}">${excluirPendente === s.id ? "Confirmar?" : "Excluir"}</button>
    </div>`).join("");

  el.innerHTML = `
    <h2 class="aba-titulo">Vendas</h2>
    <p class="aba-sub">Vendas concluídas pelos seus links de afiliado.</p>

    <div class="hero">
      <div class="hero-rotulo">💰 Comissão no mês</div>
      <div class="hero-valor">${moeda(comissaoMes)}</div>
      <div class="hero-sub">${doMes.length} venda${doMes.length === 1 ? "" : "s"} • ${moeda(totalMes)} vendidos no mês</div>
      <div class="hero-linha">
        <div class="hero-mini"><span class="valor">${moeda(comissaoTotal)}</span><span class="rotulo">comissão total</span></div>
        <div class="hero-mini"><span class="valor">${estado.sales.length}</span><span class="rotulo">vendas total</span></div>
        <div class="hero-mini"><span class="valor">${doMes.length ? moeda(comissaoMes / doMes.length) : moeda(0)}</span><span class="rotulo">média por venda</span></div>
      </div>
    </div>

    <div class="card"><div class="secao-titulo">🧾 Histórico</div>
      ${itens || vazioHtml("Nenhuma venda registrada", "Registre manualmente ou importe o CSV do painel de afiliado.", "🧾")}
    </div>

    <div class="card">
      <div class="secao-titulo">➕ Registrar venda</div>
      <label>Produto</label>
      <input id="venda-produto" type="text" placeholder="Nome do produto">
      <label>Loja</label>
      <select id="venda-loja">${LOJAS.map((l) => `<option>${l}</option>`).join("")}</select>
      <label>Valor da venda (R$)</label>
      <input id="venda-valor" type="text" inputmode="decimal" placeholder="99,90">
      <label>Comissão (R$)</label>
      <input id="venda-comissao" type="text" inputmode="decimal" placeholder="7,99">
      <label>Quantidade</label>
      <input id="venda-qtd" type="number" min="1" value="1">
      <p id="venda-status" class="status-msg"></p>
      <button type="button" id="btn-nova-venda" class="btn-principal">Registrar venda</button>
    </div>

    <div class="card">
      <div class="secao-titulo">📥 Importar CSV</div>
      <p class="aba-sub">Exporte o relatório do painel Shopee Afiliados / Amazon / Mercado Livre e importe aqui. Colunas reconhecidas: produto, valor, comissão, data, quantidade, loja.</p>
      <input id="venda-csv" type="file" accept=".csv,text/csv">
      <p id="import-status" class="status-msg ${msgImport ? "ok" : ""}">${esc(msgImport)}</p>
    </div>`;

  el.querySelectorAll("[data-excluir]").forEach((b) => b.addEventListener("click", async () => {
    if (excluirPendente === b.dataset.excluir) {
      excluirPendente = null;
      await deleteDoc(docRef("sales", b.dataset.excluir));
    } else { excluirPendente = b.dataset.excluir; renderVendas(el); }
  }));

  el.querySelector("#btn-nova-venda").addEventListener("click", async () => {
    const produto = el.querySelector("#venda-produto").value.trim();
    const st = el.querySelector("#venda-status");
    if (!produto) { st.textContent = "Informe o produto."; st.className = "status-msg erro"; return; }
    await addDoc(colRef("sales"), {
      produto,
      loja: el.querySelector("#venda-loja").value,
      valor: parseNumero(el.querySelector("#venda-valor").value),
      comissao: parseNumero(el.querySelector("#venda-comissao").value),
      qtd: Math.max(1, parseInt(el.querySelector("#venda-qtd").value, 10) || 1),
      data: new Date(),
      origem: "manual",
      criado_em: serverTimestamp()
    });
  });

  el.querySelector("#venda-csv").addEventListener("change", async (ev) => {
    const arquivo = ev.target.files[0];
    if (!arquivo) return;
    const texto = await arquivo.text();
    const vendas = parseCsvVendas(texto);
    if (!vendas.length) { msgImport = "Não reconheci vendas nesse arquivo. Confira se é o CSV do painel de afiliado."; renderVendas(el); return; }
    const batch = writeBatch(db);
    vendas.slice(0, 400).forEach((v) => {
      batch.set(docRef("sales", crypto.randomUUID()), { ...v, criado_em: serverTimestamp() });
    });
    await batch.commit();
    msgImport = `✓ ${Math.min(vendas.length, 400)} venda(s) importada(s).`;
    renderVendas(el);
  });
}
