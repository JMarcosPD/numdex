// main.js — ponto de entrada: liga os botões à máquina de estados.
//
// Atalhos de desenvolvimento (só mudam o estado visual, sem animar):
//   index.html?modo=aberta     |   index.html?modo=fechada
//   index.html?fundo=1         -> fundo cinza, só para avaliar sombras e contornos

import "./movimento.js";   // primeiro: define data-reduzir antes de qualquer animação
import { abrir, fechar, modoAtual, ocupado } from "./estado.js";
import "./ui.js";   // só precisa ser carregado: ele mesmo liga os botões da calculadora
import "./flutuantes.js";   // telinha viva da capa (passo 5)
import { minimizar, restaurar } from "./aba.js";
import "./painel.js";   // tela da esquerda: histórico e configurações

const parametros = new URLSearchParams(location.search);
const dex = document.getElementById("dex");

const modo = parametros.get("modo");
if (modo === "aberta" || modo === "fechada") {
  dex.dataset.modo = modo;
}

if (parametros.get("fundo")) {
  document.documentElement.classList.add("dev-fundo");
}

document.querySelector(".botao-abrir").addEventListener("click", abrir);
document.querySelector(".botao-min").addEventListener("click", minimizar);

/** O que o atalho global faz: chama o app de volta ou o guarda, conforme o estado. */
async function alternar() {
  if (ocupado()) return;
  const modo = modoAtual();
  if (modo === "minimizada") {
    await restaurar();
    await abrir();
  } else if (modo === "aberta") {
    await minimizar();
  } else {
    await abrir();
  }
}

// atalho.py chama numdex.alternar() via evaluate_js quando a combinação é apertada.
window.numdex = { abrir, fechar, minimizar, restaurar, alternar };
