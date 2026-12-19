// Aba Buscar: pede ao robô para procurar ofertas de um tema nas plataformas
// marcadas e postar nos destinos escolhidos. O pedido vira um documento em
// `pedidos_busca`; o robô processa e atualiza o status.
import { db } from "./firebase.js";
import { estado } from "./dados.js";
import { esc, paraData, tempoRelativo, vazioHtml } from "./utils.js";
import {
  collection, addDoc, onSnapshot, query, orderBy, limit, serverTimestamp
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";

const PLATAFORMAS = [
  { id: "Shopee", rotulo: "🛍️ Shopee" },
  { id: "Mercado Livre", rotulo: "🛒 Mercado Livre" },
  { id: "Amazon", rotulo: "📦 Amazon", nota: "conta de afiliado pendente" }
];
const DESTINOS = [
  { id: "facebook", rotulo: "📘 Página do Facebook" },
  { id: "whatsapp", rotulo: "💬 Grupo WhatsApp" }
];
const STATUS = {
  pendente: { rotulo: "⏳ pendente", classe: "alerta" },
  processando: { rotulo: "🤖 processando", classe: "rosa" },
  concluido: { rotulo: "✅ concluído", classe: "ok" },
  erro: { rotulo: "⚠️ erro", classe: "erro" }
};

// Estado do formulário (sobrevive às re-renderizações da aba).
let modo = "tema"; // "tema" | "mais_vendidos"
let tema = "";
let plataformasMarcadas = new Set(PLATAFORMAS.map((p) => p.id));
let destinosMarcados = new Set(DESTINOS.map((d) => d.id));
let quantidade = 10;
let enviando = false;
let mensagem = null; // { tipo: "ok"|"erro", texto }

// Pedidos escutados em tempo real.
let pedidos = null; // null = carregando
let erroPedidos = false;
let escutando = false;
let elementoAtual = null;

function escutarPedidos() {
  if (escutando) return;
  escutando = true;
  const q = query(collection(db, "pedidos_busca"), orderBy("criado_em", "desc"), limit(20));
  onSnapshot(q, (snap) => {
    pedidos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    erroPedidos = false;
    atualizarLista();
  }, (err) => {
    console.error("pedidos_busca", err);
    erroPedidos = true;
    atualizarLista();
  });
}

function listaHtml() {
  if (erroPedidos) {
    return vazioHtml("Não consegui carregar seus pedidos",
      "Pode ser permissão do banco de dados. Tente de novo em instantes.");
  }
  if (pedidos === null) {
    return vazioHtml("Carregando pedidos…", "Só um instante.");
  }
  if (!pedidos.length) {
    return vazioHtml("Nenhum pedido ainda",
      "Busque um tema acima e o robô procura as melhores ofertas pra você.");
  }
  return pedidos.map((p) => {
    const st = STATUS[p.status] || STATUS.pendente;
    const plats = Array.isArray(p.plataformas) ? p.plataformas.join(", ") : "";
    const dests = Array.isArray(p.destinos)
      ? p.destinos.map((d) => (DESTINOS.find((x) => x.id === d) || {}).rotulo || d).join(" · ")
      : "";
    const rel = tempoRelativo(paraData(p.criado_em));
    const quando = rel === "—" ? "agora" : rel;
    const icone = (p.modo === "mais_vendidos" || p.tema === "Mais vendidos agora") ? "🔥" : "🔎";
    return `
      <div class="pedido-item">
        <div class="pedido-topo">
          <span class="pedido-tema">${icone} ${esc(p.tema || "—")}</span>
          <span class="badge ${st.classe}">${st.rotulo}</span>
        </div>
        <p class="pedido-meta">${esc(plats)} • ${Number(p.quantidade) || 0} por plataforma${quando ? ` • ${esc(quando)}` : ""}</p>
        ${dests ? `<p class="pedido-meta">Postar em: ${esc(dests)}</p>` : ""}
      </div>`;
  }).join("");
}

function atualizarLista() {
  const lista = elementoAtual && elementoAtual.querySelector("#lista-pedidos");
  if (lista) lista.innerHTML = listaHtml();
}

function checkHtml(tipo, item, marcado) {
  return `
    <label class="check-linha check-opcao">
      <input type="checkbox" data-${tipo}="${esc(item.id)}" ${marcado ? "checked" : ""}>
      <span>${esc(item.rotulo)}${item.nota ? ` <small class="check-nota">(${esc(item.nota)})</small>` : ""}</span>
    </label>`;
}

export function renderBuscar(el) {
  elementoAtual = el;
  escutarPedidos();

  el.innerHTML = `
    <h2 class="aba-titulo">🔎 Buscar ofertas</h2>
    <p class="aba-sub">Digite um tema, marque as plataformas e o robô procura as melhores ofertas e posta pra você.</p>

    <div class="card">
      <label>Como o robô deve buscar?</label>
      <div class="modo-grupo" role="group" aria-label="Modo de busca">
        <button type="button" class="modo-btn ${modo === "tema" ? "ativo" : ""}" data-modo="tema" aria-pressed="${modo === "tema"}">🔎 Tema específico</button>
        <button type="button" class="modo-btn ${modo === "mais_vendidos" ? "ativo" : ""}" data-modo="mais_vendidos" aria-pressed="${modo === "mais_vendidos"}">🔥 Mais vendidos agora</button>
      </div>

      ${modo === "tema" ? `
      <label for="busca-tema">O que você quer vender?</label>
      <div class="busca busca-grande">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg>
        <input id="busca-tema" type="text" placeholder="Ex.: tênis, air fryer, perfume…" value="${esc(tema)}" autocomplete="off">
      </div>` : `
      <p class="mais-vendidos-info">🔥 Sem tema: o robô busca os <strong>itens mais vendidos do momento</strong> nas plataformas marcadas abaixo e posta as melhores ofertas pra você.</p>`}

      <label>Buscar em quais plataformas?</label>
      <div class="check-grupo">
        ${PLATAFORMAS.map((p) => checkHtml("plataforma", p, plataformasMarcadas.has(p.id))).join("")}
      </div>

      <label for="busca-qtd">Quantidade por plataforma</label>
      <select id="busca-qtd">
        ${[5, 10, 15, 20].map((n) => `<option value="${n}" ${n === quantidade ? "selected" : ""}>${n} ofertas</option>`).join("")}
      </select>
      <small class="busca-dica" id="busca-total"></small>

      <label>Postar onde?</label>
      <div class="check-grupo">
        ${DESTINOS.map((d) => checkHtml("destino", d, destinosMarcados.has(d.id))).join("")}
      </div>

      <p class="status-msg ${mensagem ? mensagem.tipo : ""}" id="busca-status">${mensagem ? esc(mensagem.texto) : ""}</p>
      <button id="btn-buscar-postar" class="btn-principal btn-buscar" type="button" ${enviando ? "disabled" : ""}>
        ${enviando ? "Enviando pedido…" : (modo === "mais_vendidos" ? "🔥 Buscar mais vendidos e postar" : "🔎 Buscar e postar")}
      </button>
    </div>

    <div class="card">
      <h3 class="secao-titulo">🧾 Meus pedidos</h3>
      <div id="lista-pedidos">${listaHtml()}</div>
    </div>`;

  const inputTema = el.querySelector("#busca-tema");
  const selectQtd = el.querySelector("#busca-qtd");
  const status = el.querySelector("#busca-status");
  const botao = el.querySelector("#btn-buscar-postar");
  const total = el.querySelector("#busca-total");

  function atualizarTotal() {
    const n = plataformasMarcadas.size * quantidade;
    total.textContent = plataformasMarcadas.size
      ? `Total: até ${n} ofertas (${quantidade} × ${plataformasMarcadas.size} plataforma${plataformasMarcadas.size > 1 ? "s" : ""}).`
      : "Marque pelo menos uma plataforma.";
  }
  atualizarTotal();

  el.querySelectorAll("[data-modo]").forEach((b) => b.addEventListener("click", () => {
    if (modo === b.dataset.modo) return;
    modo = b.dataset.modo;
    mensagem = null;
    renderBuscar(el);
  }));
  if (inputTema) {
    inputTema.addEventListener("input", () => { tema = inputTema.value; });
    inputTema.addEventListener("keydown", (e) => { if (e.key === "Enter") botao.click(); });
  }
  selectQtd.addEventListener("change", () => {
    quantidade = Number(selectQtd.value) || 10;
    atualizarTotal();
  });
  el.querySelectorAll("[data-plataforma]").forEach((c) => c.addEventListener("change", () => {
    c.checked ? plataformasMarcadas.add(c.dataset.plataforma) : plataformasMarcadas.delete(c.dataset.plataforma);
    atualizarTotal();
  }));
  el.querySelectorAll("[data-destino]").forEach((c) => c.addEventListener("change", () => {
    c.checked ? destinosMarcados.add(c.dataset.destino) : destinosMarcados.delete(c.dataset.destino);
  }));

  botao.addEventListener("click", async () => {
    const temaLimpo = modo === "mais_vendidos" ? "Mais vendidos agora" : tema.trim();
    function avisar(tipo, texto) {
      mensagem = { tipo, texto };
      status.className = "status-msg " + tipo;
      status.textContent = texto;
    }
    if (modo === "tema" && !temaLimpo) {
      avisar("erro", "Digite um tema primeiro (ex.: tênis).");
      if (inputTema) inputTema.focus();
      return;
    }
    if (!plataformasMarcadas.size) {
      avisar("erro", "Marque pelo menos uma plataforma.");
      return;
    }
    if (!destinosMarcados.size) {
      avisar("erro", "Marque pelo menos um destino pra postar.");
      return;
    }
    enviando = true;
    botao.disabled = true;
    botao.textContent = "Enviando pedido…";
    const pedido = {
      tema: temaLimpo,
      modo,
      plataformas: [...plataformasMarcadas],
      quantidade,
      destinos: [...destinosMarcados],
      status: "pendente",
      criado_em: serverTimestamp(),
      uid: estado.uid || null
    };
    try {
      try {
        await addDoc(collection(db, "pedidos_busca"), pedido);
      } catch (err) {
        // Regra antiga do Firestore ainda não aceita o campo `modo`:
        // tenta de novo sem ele (o tema já identifica o pedido).
        if (err && err.code === "permission-denied") {
          const { modo: _modo, ...semModo } = pedido;
          await addDoc(collection(db, "pedidos_busca"), semModo);
        } else {
          throw err;
        }
      }
      avisar("ok", modo === "mais_vendidos"
        ? "Pedido enviado! 🔥 O robô vai buscar os mais vendidos do momento e postar. Acompanhe em Meus pedidos abaixo."
        : `Pedido enviado! 🤖 O robô vai buscar “${temaLimpo}” e postar. Acompanhe em Meus pedidos abaixo.`);
      if (modo === "tema") {
        tema = "";
        if (inputTema) inputTema.value = "";
      }
    } catch (err) {
      console.error("pedidos_busca addDoc", err);
      avisar("erro", "Não consegui enviar o pedido. Confira sua internet e tente de novo.");
    } finally {
      enviando = false;
      botao.disabled = false;
      botao.textContent = modo === "mais_vendidos" ? "🔥 Buscar mais vendidos e postar" : "🔎 Buscar e postar";
    }
  });
}
