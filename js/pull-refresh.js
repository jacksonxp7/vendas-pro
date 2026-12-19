// Pull-to-refresh: puxar a tela pra baixo já estando no topo recarrega o app.
// O app carrega o site ao vivo (Capacitor server.url), então o reload fica
// dentro do próprio app e já traz dados e versão novos.
// Só age com scrollTop = 0, um dedo só, e nunca começando sobre um campo.
export function iniciarPullRefresh(opcoes = {}) {
  const conteudo = document.getElementById("conteudo");
  const app = document.getElementById("app");
  if (!conteudo || !app || app.dataset.pullRefresh) return;
  app.dataset.pullRefresh = "1";

  const indicador = document.createElement("div");
  indicador.className = "pull-refresh";
  indicador.setAttribute("aria-hidden", "true");
  indicador.innerHTML =
    '<span class="pull-refresh-spinner"></span>' +
    '<span class="pull-refresh-texto">Puxe para atualizar</span>';
  app.appendChild(indicador);
  const spinner = indicador.querySelector(".pull-refresh-spinner");
  const texto = indicador.querySelector(".pull-refresh-texto");

  const LIMIAR = 70; // px (já com resistência) pra disparar ao soltar
  const MAXIMO = 112;
  let inicioY = null;
  let distancia = 0;
  let puxando = false;
  let atualizando = false;

  function mostrar(d) {
    indicador.classList.add("arrastando");
    indicador.classList.toggle("visivel", d > 4);
    indicador.classList.toggle("pronto", d >= LIMIAR);
    indicador.style.transform = `translate(-50%, ${-72 + d}px)`;
    spinner.style.transform = `rotate(${Math.round(d * 3)}deg)`;
    texto.textContent = d >= LIMIAR ? "Solte para atualizar" : "Puxe para atualizar";
  }

  function esconder() {
    distancia = 0;
    puxando = false;
    indicador.classList.remove("arrastando", "visivel", "pronto");
    indicador.style.transform = "";
    spinner.style.transform = "";
    texto.textContent = "Puxe para atualizar";
  }

  function atualizar() {
    atualizando = true;
    puxando = false;
    indicador.classList.remove("arrastando", "pronto");
    indicador.classList.add("visivel", "atualizando");
    indicador.style.transform = "translate(-50%, 10px)";
    spinner.style.transform = "";
    texto.textContent = "Atualizando…";
    // Um instante girando pra dar o feedback, depois recarrega.
    setTimeout(() => {
      if (typeof opcoes.aoAtualizar === "function") opcoes.aoAtualizar();
      else window.location.reload();
    }, 500);
  }

  conteudo.addEventListener("touchstart", (e) => {
    if (atualizando || e.touches.length !== 1) return;
    if (conteudo.scrollTop > 0) return;
    if (e.target.closest("input, select, textarea")) return;
    inicioY = e.touches[0].clientY;
    distancia = 0;
    puxando = false;
  }, { passive: true });

  conteudo.addEventListener("touchmove", (e) => {
    if (inicioY === null || atualizando) return;
    if (e.touches.length !== 1) { inicioY = null; esconder(); return; }
    const dy = e.touches[0].clientY - inicioY;
    if (dy <= 0) { if (puxando) esconder(); return; }
    if (conteudo.scrollTop > 0) { inicioY = null; esconder(); return; }
    if (dy > 8) {
      puxando = true;
      e.preventDefault(); // segura a rolagem/bounce enquanto puxa
    }
    distancia = Math.min(dy * 0.65, MAXIMO); // resistência, igual app nativo
    mostrar(distancia);
  }, { passive: false });

  const terminar = () => {
    if (inicioY === null) return;
    inicioY = null;
    if (puxando && distancia >= LIMIAR) atualizar();
    else esconder();
  };
  conteudo.addEventListener("touchend", terminar, { passive: true });
  conteudo.addEventListener("touchcancel", terminar, { passive: true });
}
