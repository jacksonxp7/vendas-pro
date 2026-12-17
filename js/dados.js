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

  cancelar = [
    escutar("posts", "posts", 300),
    escutar("clicks", "clicks", 1000),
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
