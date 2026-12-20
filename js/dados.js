// Estado central + escuta em tempo real das coleções do usuário.
// Modelo: users/{uid}/posts|clicks|sales e users/{uid}/settings/geral
import { db } from "./firebase.js";
import {
  collection, doc, onSnapshot, query, orderBy, limit
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";

export const estado = {
  uid: null,
  nome: "",
  email: "",
  posts: [],
  clicks: [],              // SÓ cliques reais (filtrados)
  cliquesIgnorados: 0,     // quantos foram filtrados (teste/robô/duplicado)
  cliquesIgnoradosMotivos: {}, // { teste: n, robo: n, duplicado: n, antigo: n }
  temCliqueExemplo: false,
  sales: [],
  settings: { lojasAtivas: ["Shopee", "Amazon", "Mercado Livre"], postsPorDia: 3, horarioPostagem: "09:00", linksBase: {} },
  carregado: false
};

const ouvintes = new Set();
let cancelar = [];

export function aoMudar(fn) { ouvintes.add(fn); }
function avisar() { ouvintes.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }

export function colRef(nome) { return collection(db, "users", estado.uid, nome); }
export function docRef(nome, id) { return doc(db, "users", estado.uid, nome, id); }

export function iniciarDados(uid, nome, email) {
  pararDados();
  estado.uid = uid;
  estado.nome = nome || "";
  estado.email = email || "";
  estado.carregado = false;
  let pendentes = 4;
  const pronto = () => { if (--pendentes <= 0) { estado.carregado = true; avisar(); } };

  const escutar = (nome, campo, max) => onSnapshot(
    query(colRef(nome), orderBy("criado_em", "desc"), limit(max)),
    (snap) => { estado[campo] = snap.docs.map((d) => ({ id: d.id, ...d.data() })); pronto(); avisar(); },
    (err) => { console.error(nome, err); pronto(); }
  );

  let clicksUsuario = [], clicksPublicos = [];
  let postsUsuario = [], postsPublicos = [];
  const mesclarPosts = () => {
    estado.posts = [...postsUsuario, ...postsPublicos]
      .sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));
    avisar();
  };
  const mesclarCliques = () => {
    const todos = [...clicksUsuario, ...clicksPublicos]
      .sort((a, b) => new Date(a.criado_em) - new Date(b.criado_em));
    const { reais, ignorados, motivos } = filtrarCliquesReais(todos);
    estado.clicks = reais.reverse(); // mais recentes primeiro
    estado.cliquesIgnorados = ignorados;
    estado.cliquesIgnoradosMotivos = motivos;
    estado.temCliqueExemplo = todos.some((c) => c.exemplo);
    avisar();
  };

  cancelar = [
    onSnapshot(
      query(colRef("posts"), orderBy("criado_em", "desc"), limit(300)),
      (snap) => { postsUsuario = snap.docs.map((d) => ({ id: d.id, ...d.data() })); pronto(); mesclarPosts(); },
      (err) => { console.error("posts", err); pronto(); }
    ),
    onSnapshot(
      query(collection(db, "posts_publicos"), orderBy("criado_em", "desc"), limit(300)),
      (snap) => {
        postsPublicos = snap.docs.map((d) => {
          const x = d.data();
          return { id: d.id, ...x, publico: true, criado_em: x.criado_em?.toDate ? x.criado_em.toDate().toISOString() : x.criado_em };
        });
        mesclarPosts();
      },
      (err) => console.error("posts_publicos", err)
    ),
    onSnapshot(
      query(colRef("clicks"), orderBy("criado_em", "desc"), limit(1000)),
      (snap) => { clicksUsuario = snap.docs.map((d) => ({ id: d.id, ...d.data() })); pronto(); mesclarCliques(); },
      (err) => { console.error("clicks", err); pronto(); }
    ),
    onSnapshot(
      query(collection(db, "cliques"), orderBy("criado_em", "desc"), limit(1000)),
      (snap) => {
        clicksPublicos = snap.docs.map((d) => {
          const x = d.data();
          return { id: d.id, produto: x.produto || "Oferta", canal: x.canal || "link", destino: x.destino || "",
                   ua: x.ua || "", referrer: x.referrer || "",
                   criado_em: x.criado_em?.toDate ? x.criado_em.toDate().toISOString() : x.criado_em };
        });
        mesclarCliques();
      },
      (err) => console.error("cliques", err)
    ),
    escutar("sales", "sales", 500),
    onSnapshot(docRef("settings", "geral"), (snap) => {
      if (snap.exists()) estado.settings = { ...estado.settings, ...snap.data() };
      pronto(); avisar();
    }, (err) => { console.error("settings", err); pronto(); })
  ];
}

export function pararDados() {
  cancelar.forEach((fn) => { try { fn(); } catch (e) { /* já cancelado */ } });
  cancelar = [];
  estado.uid = null;
  estado.posts = []; estado.clicks = []; estado.sales = [];
  estado.cliquesIgnorados = 0; estado.cliquesIgnoradosMotivos = {};
  estado.temCliqueExemplo = false;
  estado.carregado = false;
}

// ---------------------------------------------------------------------------
// SÓ CLIQUES REAIS (pedido do Jackson, 2026-12-19): nada de teste/robô
// inflando o painel. Um clique só conta se passar em tudo:
//  1. não é exemplo/manual/canal ou produto de teste;
//  2. user-agent não é bot/headless/curl/preview de rede social;
//  3. é posterior à ativação do rastreador real (links rastreados reais
//     começaram no pacote de 19/12/2026; os cliques de 18/12 foram
//     teste/robô, confirmado pelo Jackson);
//  4. não é duplicado: mesmo produto+canal(+aparelho) em menos de 60 s
//     conta uma vez só.
// O que é filtrado não some em silêncio: vira `cliquesIgnorados` e a tela
// mostra a nota discreta "X cliques de teste ignorados".
// ---------------------------------------------------------------------------
export const INICIO_RASTREADOR_REAL = new Date("2026-12-19T21:33:00-03:00");
const JANELA_DUPLICADO_MS = 60000;
const UA_ROBO = /bot|crawler|spider|headless|curl|wget|python|scrapy|phantom|puppeteer|playwright|selenium|lighthouse|pagespeed|facebookexternalhit|facebot|whatsapp\/|telegrambot|preview|axios|node-fetch|go-http|okhttp|java\/|libwww|httpclient|postman|insomnia/i;
// Só nome EXATO de teste ("teste", "exemplo"...) — produto real com
// "teste" no nome (ex.: teste de gravidez) nunca é filtrado.
const NOME_TESTE = /^(teste|test|exemplo|example|demo|sample|oferta teste)$/i;

export function motivoIgnorarClique(c) {
  const canal = String(c.canal || "").toLowerCase();
  const produto = String(c.produto || "");
  const destino = String(c.destino || "");
  if (c.exemplo || c.manual) return "teste";
  if (["teste", "test", "manual", "exemplo"].includes(canal)) return "teste";
  if (NOME_TESTE.test(produto.trim()) || /exemplo\.invalid|vendaspro\.exemplo/.test(destino)) return "teste";
  if (c.ua && UA_ROBO.test(c.ua)) return "robo";
  const d = c.criado_em?.toDate ? c.criado_em.toDate() : new Date(c.criado_em);
  if (!isNaN(d) && d < INICIO_RASTREADOR_REAL) return "antigo";
  return null;
}

// Recebe cliques em ordem cronológica (antigo -> novo).
export function filtrarCliquesReais(cliques) {
  const reais = [];
  const motivos = {};
  const ultimoAceito = new Map(); // produto|canal|ua -> timestamp
  const ignorar = (m) => { motivos[m] = (motivos[m] || 0) + 1; };
  for (const c of cliques) {
    const motivo = motivoIgnorarClique(c);
    if (motivo) { ignorar(motivo); continue; }
    const d = c.criado_em?.toDate ? c.criado_em.toDate() : new Date(c.criado_em);
    const t = isNaN(d) ? 0 : d.getTime();
    const chave = `${c.produto || ""}|${c.canal || ""}|${c.ua || ""}`;
    const anterior = ultimoAceito.get(chave);
    if (anterior !== undefined && t - anterior < JANELA_DUPLICADO_MS) {
      ignorar("duplicado");
      continue;
    }
    ultimoAceito.set(chave, t);
    reais.push(c);
  }
  const ignorados = Object.values(motivos).reduce((a, b) => a + b, 0);
  return { reais, ignorados, motivos };
}
