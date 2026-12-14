// main.js — ponto de entrada: liga os botões à máquina de estados.
//
// Atalhos de desenvolvimento (só mudam o estado visual, sem animar):
//   index.html?modo=aberta     |   index.html?modo=fechada
//   index.html?fundo=1         -> fundo cinza, só para avaliar sombras e contornos

import "./movimento.js";   // primeiro: define data-reduzir antes de qualquer animação
import { abrir, fechar, alternar } from "./estado.js";
import "./ui.js";   // só precisa ser carregado: ele mesmo liga os botões da calculadora
import "./flutuantes.js";   // telinha viva da capa (passo 5)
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
// Por enquanto "minimizar" só fecha a capa; a aba lateral entra no passo 6.
document.querySelector(".botao-min").addEventListener("click", fechar);

// O atalho global (passo 6) vai chamar numdex.alternar() via evaluate_js.
window.numdex = { abrir, fechar, alternar };
