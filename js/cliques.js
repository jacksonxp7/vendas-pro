// Aba Cliques: SÓ cliques reais (teste/robô/duplicado filtrados em
// dados.js). KPIs, por canal, por produto e recentes.
import { estado } from "./dados.js?v=10";
import {
  esc, paraData, fmtData, nomeCanal, vazioHtml, mesmoDia, tempoRelativo,
  imagemPost, fmtNumero, seloCliquesReaisHtml, skeletonHtml
} from "./utils.js?v=10";

function origemClique(c) {
  if (!c.referrer) return "";
  try { return " • via " + new URL(c.referrer).hostname.replace(/^www\./, ""); }
  catch (e) { return ""; }
}

export function renderCliques(el) {
  if (!estado.carregado) {
    el.innerHTML = `<h2 class="aba-titulo">Cliques</h2>
      <p class="aba-sub">Carregando cliques reais…</p>${skeletonHtml(3)}`;
    return;
  }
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
        <small>${tempoRelativo(paraData(c.criado_em), hoje)} • ${fmtData(paraData(c.criado_em))}${esc(origemClique(c))}</small></span>
      <span class="badge canal-${esc(c.canal || "")}">${esc(nomeCanal(c.canal))}</span>
    </div>`;
  }).join("");

  el.innerHTML = `
    <h2 class="aba-titulo">Cliques</h2>
    <p class="aba-sub">Só cliques de pessoas nos links das suas ofertas, em tempo real. Teste, robô e clique duplicado não entram na conta.</p>
    <div class="linha-selo">${seloCliquesReaisHtml(estado.cliquesIgnorados)}</div>

    <div class="hero">
      <div class="hero-rotulo">👆 Cliques reais hoje</div>
      <div class="hero-valor">${fmtNumero(cliquesHoje)}</div>
      <div class="hero-sub">${fmtNumero(cliquesSemana)} nos últimos 7 dias • ${fmtNumero(estado.clicks.length)} no total</div>
      <div class="hero-linha">
        <div class="hero-mini"><span class="valor">${fmtNumero(estado.clicks.length)}</span><span class="rotulo">total real</span></div>
        <div class="hero-mini"><span class="valor">${fmtNumero(cliquesSemana)}</span><span class="rotulo">7 dias</span></div>
        <div class="hero-mini"><span class="valor">${fmtNumero(postsClicados)}</span><span class="rotulo">produtos clicados</span></div>
      </div>
    </div>

    <div class="card"><div class="secao-titulo">📡 Por canal</div>
      ${canais.length ? canais.map(([canal, qtd]) => `
        <div class="barra-linha">
          <span class="barra-nome">${esc(nomeCanal(canal))}</span>
          <span class="barra-trilho"><span class="barra-preenchida" style="width:${Math.round((qtd / maxCanal) * 100)}%"></span></span>
          <strong>${qtd}</strong>
        </div>`).join("")
        : vazioHtml("Nenhum clique real ainda", "Quando alguém tocar no link de uma oferta, o clique aparece aqui automaticamente.", "👆")}
    </div>

    <div class="card"><div class="secao-titulo">🔥 Por produto</div>
      ${produtos.length ? produtos.map(([nome, qtd]) => `
        <div class="barra-linha">
          <span class="barra-nome" style="width:38%">${esc(nome)}</span>
          <span class="barra-trilho"><span class="barra-preenchida" style="width:${Math.round((qtd / maxProduto) * 100)}%"></span></span>
          <strong>${qtd}</strong>
        </div>`).join("")
        : vazioHtml("Nenhum clique real ainda", "Compartilhe as ofertas e acompanhe aqui o que mais chama atenção.", "🔥")}
    </div>

    <div class="card"><div class="secao-titulo">🕐 Recentes <span class="tag">últimos ${Math.min(30, estado.clicks.length)}</span></div>
      ${recentes || vazioHtml("Sem cliques recentes", "Nada por aqui ainda — o próximo clique real aparece nesta lista.", "🕐")}
    </div>

    <div class="card card-info">
      <div class="secao-titulo">🛡️ Como a conta é feita</div>
      <ul class="lista-info">
        <li><strong>Conta:</strong> pessoa que tocou no link da oferta e foi pra loja.</li>
        <li><strong>Não conta:</strong> clique de teste, robô/prévia de rede social e toque duplicado no mesmo minuto.</li>
        <li><strong>Sem inflar:</strong> ${estado.cliquesIgnorados
          ? `${fmtNumero(estado.cliquesIgnorados)} clique${estado.cliquesIgnorados > 1 ? "s" : ""} filtrado${estado.cliquesIgnorados > 1 ? "s" : ""} até agora — fora de todos os números desta tela.`
          : "nenhum clique filtrado até agora."}</li>
      </ul>
    </div>`;

}
