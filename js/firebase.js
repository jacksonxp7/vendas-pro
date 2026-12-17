// ============================================================
// VENDAS PRO — conexão com o Firebase
// Projeto: vendas-pro-eef02 (criado em 2026-12-17, plano Spark)
// Configuração pública do app Web; a segurança vem das regras
// do Firestore + Authentication.
// ============================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCQvJ8SLRmSXzcan59E_vWSosX4CF5UVKo",
  authDomain: "vendas-pro-eef02.firebaseapp.com",
  projectId: "vendas-pro-eef02",
  storageBucket: "vendas-pro-eef02.firebasestorage.app",
  messagingSenderId: "898432927174",
  appId: "1:898432927174:web:62a848c177e54b9f7f9ec7"
};

export const firebaseConfigurado = !firebaseConfig.apiKey.startsWith("COLE_AQUI");

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
