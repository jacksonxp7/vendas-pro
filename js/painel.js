// Aba Painel: KPIs, status do robô, gráfico 7 dias, top clicados,
// últimos posts com miniatura e próximos temas sazonais.
import { estado } from "./dados.js?v=10";
import {
  esc, moeda, paraData, mesmoDia, mesmoMes, proximosEventos, vazioHtml,
  imagemPost, nomeCanal, tempoRelativo, fmtNumero, seloCliquesReaisHtml, skeletonHtml
} from "./utils.js?v=10";

const ICONES = {
  megafone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l14-6v14L3 13v-2z"/><path d="M7 13v5a2 2 0 0 0 4 0v-4"/></svg>',
  clique: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 9l10 3-4 1.5L13.5 18 9 9z"/><path d="M5 3v3M3 7h3M19 5l2-2"/></svg>',
  carrinho: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.6"/><circle cx="17" cy="20" r="1.6"/><path d="M2 3h3l2.6 12.5a1 1 0 0 0 1 .5h8.9a1 1 0 0 0 1-.8L20.5 7H6"/></svg>',
  dinheiro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5h.01M18 14.5h.01"/></svg>'
};

export function renderPainel(el) {
  if (!estado.carregado) {
    el.innerHTML = `<h2 class="aba-titulo">Painel</h2>
      <p class="aba-sub">Carregando seus números…</p>${skeletonHtml(3)}`;
    return;
  }
  const hoje = new Date();
  const postsHoje = estado.posts.filter((p) => mesmoDia(paraData(p.criado_em), hoje)).length;
  const cliquesHoje = estado.clicks.filter((c) => mesmoDia(paraData(c.criado_em), hoje)).length;
  const vendasMes = estado.sales.filter((s) => mesmoMes(paraData(s.data) || paraData(s.criado_em), hoje));
  const comissaoMes = vendasMes.reduce((t, s) => t + (Number(s.comissao) || 0), 0);
  const valorMes = vendasMes.reduce((t, s) => t + (Number(s.valor) || 0), 0);
  const conversao = estado.clicks.length
    ? Math.round((estado.sales.length / estado.clicks.length) * 1000) / 10 : 0;

  // Gráfico 7 dias: cliques x vendas (barras CSS)
  const dias = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - i);
    dias.push({
      rotulo: d.toLocaleDateString("pt-BR", { weekday: "narrow" }),
      cliques: estado.clicks.filter((c) => mesmoDia(paraData(c.criado_em), d)).length,
      vendas: estado.sales.filter((s) => mesmoDia(paraData(s.data) || paraData(s.criado_em), d)).length
    });
  }
  const maximo = Math.max(1, ...dias.flatMap((d) => [d.cliques, d.vendas]));
  const barras = dias.map((d) => `
    <div class="grafico-dia">
      <div class="grafico-barras">
        <div class="barra cliques" style="height:${Math.round((d.cliques / maximo) * 100)}%" title="${d.cliques} cliques"></div>
        <div class="barra vendas" style="height:${Math.round((d.vendas / maximo) * 100)}%" title="${d.vendas} vendas"></div>
      </div>
      <span class="grafico-rotulo">${esc(d.rotulo)}</span>
      <span class="grafico-num">${d.cliques}/${d.vendas}</span>
    </div>`).join("");

  // Top 5 produtos por cliques (com miniatura do post correspondente, se houver)
  const porProduto = {};
  estado.clicks.forEach((c) => { const k = c.produto || "—"; porProduto[k] = (porProduto[k] || 0) + 1; });
  const top = Object.entries(porProduto).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topHtml = top.length
    ? top.map(([nome, qtd], i) => {
        const post = estado.posts.find((p) => p.produto === nome);
        return `
        <div class="linha-item"><span class="rank">${i + 1}</span>
          <img class="miniatura" src="${esc(imagemPost(post))}" alt="" loading="lazy"
               onerror="this.onerror=null;this.src='logo.png'">
          <span class="linha-nome"><strong>${esc(nome)}</strong></span>
          <span class="badge rosa">${qtd} clique${qtd > 1 ? "s" : ""}</span></div>`;
      }).join("")
    : vazioHtml("Nenhum clique real ainda", "Quando pessoas clicarem nos links das ofertas, os produtos mais clicados aparecem aqui. Cliques de teste e robô não contam.", "👆");

  // Últimos posts com miniatura
  const ultimos = estado.posts.slice(0, 5);
  const ultimosHtml = ultimos.length
    ? ultimos.map((p) => `
        <div class="linha-item">
          <img class="miniatura" src="${esc(imagemPost(p))}" alt="" loading="lazy"
               onerror="this.onerror=null;this.src='logo.png'">
          <span class="linha-nome"><strong>${esc(p.produto)}</strong><br>
            <small>${esc(p.loja || "")} • ${esc(nomeCanal(p.canal))} • ${tempoRelativo(paraData(p.criado_em), hoje)}</small></span>
          <span class="badge ${p.status === "postado" ? "ok" : "alerta"}">${p.status === "postado" ? "postado" : "pronto"}</span>
        </div>`).join("")
    : vazioHtml("Nenhum post ainda", "O robô posta o pacote de ofertas todo dia às 08:20.");

  const eventos = proximosEventos(3).map((e) => `
    <div class="linha-item">
      <span class="linha-nome"><strong>${esc(e.nome)}</strong><br><small>${esc(e.categorias)}</small></span>
      <span class="badge ${e.faltamDias <= 21 ? "alerta" : ""}">${e.faltamDias === 0 ? "hoje" : `em ${e.faltamDias} dia${e.faltamDias > 1 ? "s" : ""}`}</span>
    </div>`).join("");

  const hora = hoje.getHours();
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const proximoPacote = hora < 8 || (hora === 8 && hoje.getMinutes() < 20)
    ? "hoje às 08:20" : "amanhã às 08:20";

  el.innerHTML = `
    <h2 class="aba-titulo">${saudacao}${estado.nome ? ", " + esc(estado.nome.split(" ")[0]) : ""}! 👋</h2>
    <p class="aba-sub">Seu robô de ofertas trabalhando por você.</p>

    <div class="hero">
      <div class="hero-rotulo">💰 Comissão no mês</div>
      <div class="hero-valor">${moeda(comissaoMes)}</div>
      <div class="hero-sub">${vendasMes.length} venda${vendasMes.length === 1 ? "" : "s"} • ${moeda(valorMes)} vendidos no mês</div>
      <div class="hero-linha">
        <div class="hero-mini"><span class="valor">${fmtNumero(cliquesHoje)}</span><span class="rotulo">cliques reais hoje</span></div>
        <div class="hero-mini"><span class="valor">${postsHoje}</span><span class="rotulo">posts hoje</span></div>
        <div class="hero-mini"><span class="valor">${String(conversao).replace(".", ",")}%</span><span class="rotulo">conversão</span></div>
      </div>
    </div>

    <div class="linha-selo">${seloCliquesReaisHtml(estado.cliquesIgnorados)}</div>

    <div class="cards-resumo">
      <div class="card-num"><span class="icone">${ICONES.megafone}</span><span class="card-valor">${postsHoje}</span><span class="card-rotulo">posts hoje</span><small>${estado.posts.length} no total</small></div>
      <div class="card-num"><span class="icone">${ICONES.clique}</span><span class="card-valor">${fmtNumero(cliquesHoje)}</span><span class="card-rotulo">cliques reais hoje</span><small>${fmtNumero(estado.clicks.length)} no total</small></div>
      <div class="card-num"><span class="icone">${ICONES.carrinho}</span><span class="card-valor">${vendasMes.length}</span><span class="card-rotulo">vendas no mês</span><small>${moeda(valorMes)} vendidos</small></div>
      <div class="card-num destaque"><span class="icone">${ICONES.dinheiro}</span><span class="card-valor">${moeda(comissaoMes)}</span><span class="card-rotulo">comissão no mês</span><small>estimativa registrada</small></div>
    </div>

    <div class="card">
      <div class="robo-status">
        <img class="robo-avatar" src="logo.png" alt="Mega Promos">
        <div class="robo-info">
          <strong>Robô Mega Promos <span class="ponto-online"></span></strong>
          <p>Ativo • próximo pacote de ofertas ${proximoPacote}</p>
        </div>
        <span class="badge ok">ativo</span>
      </div>
      <div class="canais-lista">
        <span class="canal-pill"><span class="ponto-online"></span>📘 Página Facebook</span>
        <span class="canal-pill"><span class="ponto-online"></span>💬 Grupo WhatsApp</span>
        <span class="canal-pill"><span class="ponto-online"></span>🛍️ Shopee Afiliados</span>
        <span class="canal-pill"><span class="ponto-online"></span>🛒 Mercado Livre</span>
      </div>
    </div>

    <div class="card">
      <div class="secao-titulo">Últimos 7 dias <span class="tag">cliques × vendas</span></div>
      <div class="grafico">${barras}</div>
      <p class="legenda-grafico"><span class="ponto cliques"></span> cliques &nbsp; <span class="ponto vendas"></span> vendas</p>
    </div>

    <div class="card"><div class="secao-titulo">🔥 Produtos mais clicados <span class="tag">cliques reais</span></div>${topHtml}</div>
    <div class="card"><div class="secao-titulo">🆕 Últimos posts <span class="tag">${estado.posts.length} total</span></div>${ultimosHtml}</div>
    <div class="card"><div class="secao-titulo">🗓️ Próximos temas sazonais</div>${eventos}</div>`;

}
