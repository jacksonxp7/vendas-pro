// Aba Painel: resumo do robô de vendas.
import { estado } from "./dados.js";
import { esc, moeda, paraData, mesmoDia, mesmoMes, proximosEventos, vazioHtml } from "./utils.js";

export function renderPainel(el) {
  const hoje = new Date();
  const postsHoje = estado.posts.filter((p) => mesmoDia(paraData(p.criado_em), hoje)).length;
  const cliquesHoje = estado.clicks.filter((c) => mesmoDia(paraData(c.criado_em), hoje)).length;
  const vendasMes = estado.sales.filter((s) => mesmoMes(paraData(s.data) || paraData(s.criado_em), hoje));
  const comissaoMes = vendasMes.reduce((t, s) => t + (Number(s.comissao) || 0), 0);
  const valorMes = vendasMes.reduce((t, s) => t + (Number(s.valor) || 0), 0);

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

  // Top 5 produtos por cliques
  const porProduto = {};
  estado.clicks.forEach((c) => { const k = c.produto || "—"; porProduto[k] = (porProduto[k] || 0) + 1; });
  const top = Object.entries(porProduto).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topHtml = top.length
    ? top.map(([nome, qtd], i) => `
        <div class="linha-item"><span class="rank">${i + 1}</span>
          <span class="linha-nome">${esc(nome)}</span>
          <span class="badge">${qtd} clique${qtd > 1 ? "s" : ""}</span></div>`).join("")
    : vazioHtml("Nenhum clique ainda", "Quando os links dos posts forem clicados, os produtos mais clicados aparecem aqui.");

  const eventos = proximosEventos(3).map((e) => `
    <div class="linha-item">
      <span class="linha-nome"><strong>${esc(e.nome)}</strong><br><small>${esc(e.categorias)}</small></span>
      <span class="badge ${e.faltamDias <= 21 ? "alerta" : ""}">${e.faltamDias === 0 ? "hoje" : `em ${e.faltamDias} dia${e.faltamDias > 1 ? "s" : ""}`}</span>
    </div>`).join("");

  const hora = hoje.getHours();
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";

  el.innerHTML = `
    <h2 class="aba-titulo">${saudacao}${estado.nome ? ", " + esc(estado.nome.split(" ")[0]) : ""}!</h2>
    <p class="aba-sub">Resumo do seu robô de vendas.</p>

    <div class="cards-resumo">
      <div class="card-num"><span class="card-valor">${postsHoje}</span><span class="card-rotulo">posts hoje</span><small>${estado.posts.length} no total</small></div>
      <div class="card-num"><span class="card-valor">${cliquesHoje}</span><span class="card-rotulo">cliques hoje</span><small>${estado.clicks.length} no total</small></div>
      <div class="card-num"><span class="card-valor">${vendasMes.length}</span><span class="card-rotulo">vendas no mês</span><small>${moeda(valorMes)} vendidos</small></div>
      <div class="card-num destaque"><span class="card-valor">${moeda(comissaoMes)}</span><span class="card-rotulo">comissão no mês</span><small>estimativa registrada</small></div>
    </div>

    <div class="card">
      <h3>Últimos 7 dias</h3>
      <div class="grafico">${barras}</div>
      <p class="legenda-grafico"><span class="ponto cliques"></span> cliques &nbsp; <span class="ponto vendas"></span> vendas</p>
    </div>

    <div class="card"><h3>Produtos mais clicados</h3>${topHtml}</div>
    <div class="card"><h3>Próximos temas sazonais</h3>${eventos}</div>`;
}
