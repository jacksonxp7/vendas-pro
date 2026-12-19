// Buscar ofertas: pede ao robô para procurar ofertas de um tema (ou os mais
// vendidos do momento) nas plataformas marcadas e postar nos destinos
// escolhidos. O pedido vira um documento em `pedidos_busca`; o robô
// processa e atualiza o status.
//
// O formulário é reutilizável: aparece no topo da aba Posts (card
// minimizável com dois toques) e na aba Buscar (com a lista "Meus pedidos").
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
const CHAVE_MINIMIZADA = "megaPromosBuscaMinimizada";

// Estado do formulário (compartilhado entre Posts e aba Buscar;
// sobrevive às re-renderizações).
let modo = "tema"; // "tema" | "mais_vendidos"
let tema = "";
let plataformasMarcadas = new Set(PLATAFORMAS.map((p) => p.id));
let destinosMarcados = new Set(DESTINOS.map((d) => d.id));
let quantidadeTexto = "1"; // caixa numérica: padrão 1, texto preservado entre telas
let enviando = false;
let mensagem = null; // { tipo: "ok"|"erro", texto }
let contadorFormulario = 0;

// Pedidos escutados em tempo real.
let pedidos = null; // null = carregando
let erroPedidos = false;
let escutando = false;
let elementoAtual = null;

function buscaMinimizada() {
  try { return localStorage.getItem(CHAVE_MINIMIZADA) === "1"; } catch (e) { return false; }
}
function salvarMinimizada(valor) {
  try { localStorage.setItem(CHAVE_MINIMIZADA, valor ? "1" : "0"); } catch (e) { /* sem persistência */ }
}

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
    const chave = String(p.status || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const st = STATUS[chave] || STATUS.pendente;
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

// Monta o card de busca dentro de `el`.
// opcoes: { compacto: espaçamento menor (Posts),
//           minimizavel: cabeçalho com dois toques / botão ▾▸ pra
//                        minimizar e maximizar (estado salvo) }
export function montarFormularioBusca(el, opcoes = {}) {
  const { compacto = false, minimizavel = false } = opcoes;
  escutarPedidos();
  const uid = `busca${++contadorFormulario}`;
  const minimizada = minimizavel && buscaMinimizada();

  el.innerHTML = `
    <div class="card busca-card${compacto ? " compacto" : ""}${minimizada ? " minimizada" : ""}">
      ${minimizavel ? `
      <div class="busca-cabecalho" title="Dois toques para ${minimizada ? "maximizar" : "minimizar"}">
        <div class="busca-cabecalho-textos">
          <span class="busca-titulo">🔎 Buscar e postar</span>
          <small class="busca-dica-min">${minimizada ? "dois toques pra maximizar" : "dois toques pra minimizar"}</small>
        </div>
        <button type="button" class="busca-toggle" aria-expanded="${!minimizada}"
                aria-label="${minimizada ? "Maximizar" : "Minimizar"} busca">${minimizada ? "▸" : "▾"}</button>
      </div>` : ""}
      <div class="busca-corpo"><div class="busca-corpo-interno">
        <label>Como o robô deve buscar?</label>
        <div class="modo-grupo" role="group" aria-label="Modo de busca">
          <button type="button" class="modo-btn ${modo === "tema" ? "ativo" : ""}" data-modo="tema" aria-pressed="${modo === "tema"}">🔎 Tema específico</button>
          <button type="button" class="modo-btn ${modo === "mais_vendidos" ? "ativo" : ""}" data-modo="mais_vendidos" aria-pressed="${modo === "mais_vendidos"}">🔥 Mais vendidos agora</button>
        </div>

        ${modo === "tema" ? `
        <label for="${uid}-tema">O que você quer vender?</label>
        <div class="busca busca-grande">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg>
          <input id="${uid}-tema" class="campo-tema" type="text" placeholder="Ex.: tênis, air fryer, perfume…" value="${esc(tema)}" autocomplete="off">
        </div>` : `
        <p class="mais-vendidos-info">🔥 Sem tema: o robô busca os <strong>itens mais vendidos do momento</strong> nas plataformas marcadas abaixo e posta as melhores ofertas pra você.</p>`}

        <label>Buscar em quais plataformas?</label>
        <div class="check-grupo">
          ${PLATAFORMAS.map((p) => checkHtml("plataforma", p, plataformasMarcadas.has(p.id))).join("")}
        </div>

        <label for="${uid}-qtd">Quantidade por plataforma</label>
        <input id="${uid}-qtd" class="campo-qtd" type="number" min="1" max="50" step="1"
               inputmode="numeric" pattern="[0-9]*" value="${esc(quantidadeTexto)}"
               aria-describedby="${uid}-qtd-dica" autocomplete="off">
        <small id="${uid}-qtd-dica" class="busca-dica">Digite de 1 a 50 ofertas por plataforma.</small>
        <small class="busca-dica campo-total"></small>

        <label>Postar onde?</label>
        <div class="check-grupo">
          ${DESTINOS.map((d) => checkHtml("destino", d, destinosMarcados.has(d.id))).join("")}
        </div>

        <p class="status-msg campo-status ${mensagem ? mensagem.tipo : ""}">${mensagem ? esc(mensagem.texto) : ""}</p>
        <button class="btn-principal btn-buscar btn-enviar" type="button" ${enviando ? "disabled" : ""}>
          ${enviando ? "Enviando pedido…" : (modo === "mais_vendidos" ? "🔥 Buscar mais vendidos e postar" : "🔎 Buscar e postar")}
        </button>
      </div></div>
    </div>`;

  const card = el.querySelector(".busca-card");
  const inputTema = el.querySelector(".campo-tema");
  const inputQtd = el.querySelector(".campo-qtd");
  const status = el.querySelector(".campo-status");
  const botao = el.querySelector(".btn-enviar");
  const total = el.querySelector(".campo-total");

  // Minimizar/maximizar: dois toques no cabeçalho ou botão ▾/▸.
  if (minimizavel) {
    const cabecalho = el.querySelector(".busca-cabecalho");
    const toggle = el.querySelector(".busca-toggle");
    const dica = el.querySelector(".busca-dica-min");
    const alternar = () => {
      const agora = !card.classList.contains("minimizada");
      card.classList.toggle("minimizada", agora);
      salvarMinimizada(agora);
      toggle.textContent = agora ? "▸" : "▾";
      toggle.setAttribute("aria-expanded", String(!agora));
      toggle.setAttribute("aria-label", (agora ? "Maximizar" : "Minimizar") + " busca");
      cabecalho.title = "Dois toques para " + (agora ? "maximizar" : "minimizar");
      dica.textContent = agora ? "dois toques pra maximizar" : "dois toques pra minimizar";
    };
    let ultimoToque = 0;
    cabecalho.addEventListener("click", (e) => {
      if (e.target.closest(".busca-toggle")) return;
      const agora = Date.now();
      if (agora - ultimoToque < 400) {
        ultimoToque = 0;
        alternar();
      } else {
        ultimoToque = agora;
      }
    });
    toggle.addEventListener("click", (e) => {
      e.stopPropagation();
      ultimoToque = 0;
      alternar();
    });
  }

  function quantidadeValida() {
    const texto = quantidadeTexto.trim();
    if (!/^\d+$/.test(texto)) return null;
    const n = Number(texto);
    return Number.isInteger(n) && n >= 1 && n <= 50 ? n : null;
  }
  function atualizarTotal() {
    const quantidade = quantidadeValida();
    if (quantidade === null) {
      total.textContent = "Quantidade inválida: digite um número inteiro de 1 a 50.";
      return;
    }
    const n = plataformasMarcadas.size * quantidade;
    total.textContent = plataformasMarcadas.size
      ? `Total: até ${n} oferta${n > 1 ? "s" : ""} (${quantidade} × ${plataformasMarcadas.size} plataforma${plataformasMarcadas.size > 1 ? "s" : ""}).`
      : "Marque pelo menos uma plataforma.";
  }
  atualizarTotal();

  el.querySelectorAll("[data-modo]").forEach((b) => b.addEventListener("click", () => {
    if (modo === b.dataset.modo) return;
    modo = b.dataset.modo;
    mensagem = null;
    montarFormularioBusca(el, opcoes);
  }));
  if (inputTema) {
    inputTema.addEventListener("input", () => { tema = inputTema.value; });
    inputTema.addEventListener("keydown", (e) => { if (e.key === "Enter") botao.click(); });
  }
  inputQtd.addEventListener("input", () => {
    quantidadeTexto = inputQtd.value;
    atualizarTotal();
  });
  inputQtd.addEventListener("keydown", (e) => { if (e.key === "Enter") botao.click(); });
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
      status.className = "status-msg campo-status " + tipo;
      status.textContent = texto;
    }
    if (modo === "tema" && !temaLimpo) {
      avisar("erro", "Digite um tema primeiro (ex.: tênis).");
      if (inputTema) inputTema.focus();
      return;
    }
    const quantidade = quantidadeValida();
    if (quantidade === null) {
      avisar("erro", "Quantidade inválida: digite um número inteiro de 1 a 50 por plataforma.");
      inputQtd.focus();
      inputQtd.select();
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
    const acompanhar = compacto
      ? "Acompanhe na aba Buscar, em Meus pedidos."
      : "Acompanhe em Meus pedidos abaixo.";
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
        ? `Pedido enviado! 🔥 O robô vai buscar os mais vendidos do momento e postar. ${acompanhar}`
        : `Pedido enviado! 🤖 O robô vai buscar “${temaLimpo}” e postar. ${acompanhar}`);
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

export function renderBuscar(el) {
  elementoAtual = el;
  escutarPedidos();

  el.innerHTML = `
    <h2 class="aba-titulo">🔎 Buscar ofertas</h2>
    <p class="aba-sub">Digite um tema, marque as plataformas e o robô procura as melhores ofertas e posta pra você.</p>

    <div class="busca-form-wrap"></div>

    <div class="card">
      <h3 class="secao-titulo">🧾 Meus pedidos</h3>
      <div id="lista-pedidos">${listaHtml()}</div>
    </div>`;

  montarFormularioBusca(el.querySelector(".busca-form-wrap"), {});
}
