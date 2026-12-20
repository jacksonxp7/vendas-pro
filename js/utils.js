// Utilidades compartilhadas do Mega Promos.
export const LOJAS = ["Shopee", "Amazon", "Mercado Livre"];
export const CANAIS = [
  { id: "whatsapp", nome: "WhatsApp" },
  { id: "facebook", nome: "Facebook" },
  { id: "instagram", nome: "Instagram" }
];

const CANAIS_EXTRA = { teste: "Teste", link: "Link", grupo: "Grupo WhatsApp", pagina: "Página Facebook" };

export function nomeCanal(id) {
  const c = CANAIS.find((x) => x.id === id);
  if (c) return c.nome;
  return CANAIS_EXTRA[id] || id || "—";
}

// Foto do post (robô grava imagem_url; aceita variações) com fallback na logo.
export function imagemPost(p) {
  const url = p && (p.imagem_url || p.imagem || p.foto || p.foto_url);
  return url && /^https?:\/\//.test(url) ? url : "logo.png";
}

// Melhor link do post: rastreado > link (posts_publicos) > afiliado.
export function linkPost(p) {
  return (p && (p.linkRastreavel || p.link || p.linkAfiliado)) || "";
}

// "agora", "há 5 min", "há 3 h", "ontem 21:04", senão data curta.
export function tempoRelativo(d, agora = new Date()) {
  if (!d) return "—";
  const min = Math.floor((agora - d) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24 && mesmoDia(d, agora)) return `há ${h} h`;
  const ontem = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1);
  if (mesmoDia(d, ontem)) return "ontem " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return fmtData(d);
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

export function moeda(v) {
  return (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Aceita "1.234,56", "1234.56", "R$ 49,90" etc.
export function parseNumero(s) {
  if (typeof s === "number") return s;
  let t = String(s ?? "").replace(/[R$\s]/g, "");
  if (!t) return 0;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(t);
  return isNaN(n) ? 0 : n;
}

// Timestamp do Firestore, Date, número ou string -> Date (ou null)
export function paraData(v) {
  if (!v) return null;
  if (typeof v.toDate === "function") return v.toDate();
  const d = new Date(v);
  return isNaN(d) ? null : d;
}

export function mesmoDia(a, b) {
  return a && b && a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function mesmoMes(a, b) {
  return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function fmtData(d) {
  if (!d) return "—";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) +
    " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function fmtDia(d) {
  return d ? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
}

export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = texto;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
    ta.remove();
    return ok;
  }
}

export function vazioHtml(titulo, texto, icone = "🛍️") {
  return `<div class="vazio"><div class="vazio-icone" aria-hidden="true">${icone}</div>
    <div class="vazio-titulo">${esc(titulo)}</div><p>${esc(texto)}</p></div>`;
}

// Número grande legível com separador de milhar (1.234).
export function fmtNumero(n) {
  return (Number(n) || 0).toLocaleString("pt-BR");
}

// Selo "cliques reais" + nota discreta dos filtrados (nunca infla número).
export function seloCliquesReaisHtml(ignorados = 0) {
  return `<span class="selo-real" title="Só contam cliques de pessoas: teste, robô e duplicados ficam de fora">✓ cliques reais</span>` +
    (ignorados > 0
      ? `<span class="nota-ignorados">${fmtNumero(ignorados)} clique${ignorados > 1 ? "s" : ""} de teste/robô ignorado${ignorados > 1 ? "s" : ""}</span>`
      : "");
}

// Esqueleto de carregamento (shimmer) enquanto os dados não chegam.
export function skeletonHtml(linhas = 3) {
  let html = `<div class="skeleton-wrap" role="status" aria-label="Carregando">`;
  html += `<div class="skeleton skeleton-hero"></div>`;
  for (let i = 0; i < linhas; i++) {
    html += `<div class="skeleton-card"><div class="skeleton skeleton-foto"></div>
      <div class="skeleton-linhas"><div class="skeleton skeleton-linha larga"></div>
      <div class="skeleton skeleton-linha curta"></div></div></div>`;
  }
  return html + `</div>`;
}

// Calendário sazonal resumido (espelho do calendario_sazonal.json do robô).
export const CALENDARIO = [
  { nome: "Verão", dia: 21, mes: 12, categorias: "praia, piscina, ventilação, proteção solar" },
  { nome: "Natal", dia: 25, mes: 12, categorias: "presentes, eletrônicos, brinquedos" },
  { nome: "Ano Novo", dia: 1, mes: 1, categorias: "festa, roupa branca, bebidas" },
  { nome: "Volta às Aulas", dia: 5, mes: 2, categorias: "material escolar, mochilas, eletrônicos de estudo" },
  { nome: "Carnaval", dia: 17, mes: 2, categorias: "fantasias, acessórios de festa, caixas de som" },
  { nome: "Dia da Mulher", dia: 8, mes: 3, categorias: "beleza, perfumes, presentes" },
  { nome: "Páscoa", dia: 5, mes: 4, categorias: "chocolates, presentes, cozinha" },
  { nome: "Dia das Mães", dia: 10, mes: 5, categorias: "beleza, eletrodomésticos, presentes" },
  { nome: "Dia dos Namorados", dia: 12, mes: 6, categorias: "presentes, perfumes, eletrônicos" },
  { nome: "Festa Junina", dia: 24, mes: 6, categorias: "decoração junina, cozinha" },
  { nome: "Inverno", dia: 21, mes: 6, categorias: "aquecedores, cobertores, roupas de frio" },
  { nome: "Dia dos Pais", dia: 9, mes: 8, categorias: "eletrônicos, ferramentas, presentes" },
  { nome: "Dia das Crianças", dia: 12, mes: 10, categorias: "brinquedos, eletrônicos, roupas infantis" },
  { nome: "Black Friday", dia: 27, mes: 11, categorias: "eletrônicos, eletrodomésticos, tudo em oferta" }
];

// Próximos eventos a partir de hoje (com data resolvida, rolando pro ano seguinte).
export function proximosEventos(qtd = 3, hoje = new Date()) {
  const base = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return CALENDARIO.map((e) => {
    let data = new Date(base.getFullYear(), e.mes - 1, e.dia);
    if (data < base) data = new Date(base.getFullYear() + 1, e.mes - 1, e.dia);
    return { ...e, data, faltamDias: Math.round((data - base) / 86400000) };
  }).sort((a, b) => a.data - b.data).slice(0, qtd);
}
