// Mega Promos — navegação entre abas e ligação com os dados.
import { iniciarAuth } from "./auth.js?v=6";
import { estado, iniciarDados, pararDados, aoMudar } from "./dados.js?v=10";
import { renderPainel } from "./painel.js?v=10";
import { renderPosts } from "./posts.js?v=10";
import { renderBuscar } from "./buscar.js?v=10";
import { iniciarPullRefresh } from "./pull-refresh.js?v=6";
import { renderCliques } from "./cliques.js?v=10";
import { renderVendas } from "./vendas.js?v=10";
import { renderConfigs } from "./configs.js?v=10";

const ABAS = {
  painel: renderPainel,
  posts: renderPosts,
  buscar: renderBuscar,
  cliques: renderCliques,
  vendas: renderVendas,
  configs: renderConfigs
};
let abaAtual = "painel";

function renderizar() {
  if (!estado.uid) return;
  const el = document.getElementById("aba-" + abaAtual);
  // Não redesenha por cima de um formulário sendo preenchido.
  const foco = document.activeElement;
  if (foco && el.contains(foco) && ["INPUT", "SELECT", "TEXTAREA"].includes(foco.tagName)) return;
  ABAS[abaAtual](el);
}

function trocarAba(nome) {
  abaAtual = nome;
  document.querySelectorAll(".aba").forEach((s) => s.classList.toggle("oculto", s.id !== "aba-" + nome));
  document.querySelectorAll(".menu-btn").forEach((b) => b.classList.toggle("ativo", b.dataset.aba === nome));
  document.getElementById("conteudo").scrollTop = 0;
  renderizar();
}

document.querySelectorAll(".menu-btn").forEach((b) =>
  b.addEventListener("click", () => trocarAba(b.dataset.aba)));

// Puxar pra baixo no topo recarrega (todas as abas).
iniciarPullRefresh();

aoMudar(renderizar);

iniciarAuth(
  (user, nome) => {
    document.getElementById("topo-saudacao").textContent = nome ? `Olá, ${nome.split(" ")[0]}!` : "Olá!";
    document.getElementById("topo-usuario").textContent = nome || user.email;
    iniciarDados(user.uid, nome, user.email);
    trocarAba("painel");
  },
  () => pararDados()
);
