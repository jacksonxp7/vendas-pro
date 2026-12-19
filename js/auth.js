// Login / cadastro / logout — tudo dentro da página.
import { auth, db, firebaseConfigurado } from "./firebase.js";
import {
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { doc, setDoc, getDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
let modoCadastro = false;

const ERROS = {
  "auth/invalid-email": "E-mail inválido.",
  "auth/user-not-found": "Conta não encontrada. Confira o e-mail ou crie uma conta.",
  "auth/wrong-password": "Senha incorreta.",
  "auth/invalid-credential": "E-mail ou senha incorretos.",
  "auth/email-already-in-use": "Este e-mail já tem conta. Toque em Entrar.",
  "auth/weak-password": "Senha fraca: use pelo menos 6 caracteres.",
  "auth/network-request-failed": "Sem conexão. Confira a internet e tente de novo.",
  "auth/too-many-requests": "Muitas tentativas. Espere um pouco e tente de novo."
};

function status(msg, erro = true) {
  const el = $("login-status");
  el.textContent = msg || "";
  el.className = "status-msg" + (erro ? " erro" : " ok");
}

function alternarModo() {
  modoCadastro = !modoCadastro;
  $("login-nome-wrap").classList.toggle("oculto", !modoCadastro);
  $("btn-entrar").classList.toggle("oculto", modoCadastro);
  $("btn-cadastrar").classList.toggle("oculto", !modoCadastro);
  $("btn-alternar-login").textContent = modoCadastro ? "Já tenho conta" : "Ainda não tenho conta";
  status("");
}

async function garantirDocUsuario(user, nome) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      nome: nome || user.displayName || "",
      email: user.email,
      criado_em: serverTimestamp()
    });
  }
  return snap.exists() ? (snap.data().nome || nome || "") : (nome || "");
}

// Splash de carregamento: fica visível (HTML) até o Firebase Auth dizer
// se há sessão. Assim quem já está logado nunca vê a tela de login piscar.
let splashResolvida = false;
function esconderSplash() {
  if (splashResolvida) return;
  splashResolvida = true;
  const splash = $("tela-splash");
  if (!splash) return;
  splash.classList.add("splash-saindo");
  setTimeout(() => splash.classList.add("oculto"), 350);
}

export function iniciarAuth(aoLogar, aoSair) {
  // Segurança: se o Auth demorar/falhar, não trava na splash —
  // mostra o login (o onAuthStateChanged corrige depois, se logar).
  setTimeout(() => {
    if (!splashResolvida) {
      esconderSplash();
      if ($("app").classList.contains("oculto")) {
        $("tela-login").classList.remove("oculto");
      }
    }
  }, 6000);

  if (!firebaseConfigurado) {
    esconderSplash();
    $("tela-login").classList.remove("oculto");
    status("⚠️ Firebase não configurado ainda. Cole a configuração do projeto novo em js/firebase.js (veja o README).");
    $("btn-entrar").disabled = true;
    $("btn-cadastrar").disabled = true;
  }

  $("btn-alternar-login").addEventListener("click", alternarModo);

  $("btn-entrar").addEventListener("click", async () => {
    const email = $("login-email").value.trim();
    const senha = $("login-senha").value;
    if (!email || !senha) return status("Preencha e-mail e senha.");
    status("Entrando…", false);
    try {
      await signInWithEmailAndPassword(auth, email, senha);
    } catch (e) { status(ERROS[e.code] || "Não foi possível entrar. Tente de novo."); }
  });

  $("btn-cadastrar").addEventListener("click", async () => {
    const email = $("login-email").value.trim();
    const senha = $("login-senha").value;
    const nome = $("login-nome").value.trim();
    if (!email || !senha) return status("Preencha e-mail e senha.");
    status("Criando conta…", false);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, senha);
      if (nome) await updateProfile(cred.user, { displayName: nome });
      await garantirDocUsuario(cred.user, nome);
    } catch (e) { status(ERROS[e.code] || "Não foi possível criar a conta. Tente de novo."); }
  });

  onAuthStateChanged(auth, async (user) => {
    if (user) {
      let nome = user.displayName || "";
      try { nome = await garantirDocUsuario(user, nome) || nome; } catch (e) { /* segue sem nome */ }
      $("tela-login").classList.add("oculto");
      $("app").classList.remove("oculto");
      esconderSplash();
      aoLogar(user, nome);
    } else {
      $("app").classList.add("oculto");
      $("tela-login").classList.remove("oculto");
      esconderSplash();
      aoSair();
    }
  });
}

export async function sair() { await signOut(auth); }
