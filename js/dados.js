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
  clicks: [],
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
    estado.clicks = [...clicksUsuario, ...clicksPublicos]
      .sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));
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
  estado.carregado = false;
}
