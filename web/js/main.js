// main.js — ponto de entrada: liga os botões à máquina de estados.
//
// Atalhos de desenvolvimento (só mudam o estado visual, sem animar):
//   index.html?modo=aberta     |   index.html?modo=fechada
//   index.html?fundo=1         -> fundo cinza, só para avaliar sombras e contornos

import "./movimento.js";   // primeiro: define data-reduzir antes de qualquer animação
import { abrir, fechar, modoAtual, ocupado } from "./estado.js";
import "./ui.js";   // só precisa ser carregado: ele mesmo liga os botões da calculadora
import "./flutuantes.js";   // telinha viva da capa (passo 5)
import "./memoria.js";   // economia de RAM quando o app está parado
import { minimizar, restaurar } from "./aba.js";
import { config } from "./config.js";
import * as janela from "./janela.js";
import { avisarAtalhoOcupado } from "./painel.js";   // também carrega a tela da esquerda (histórico e configurações)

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
    janela.focar();   // o app volta para a frente e já pode ser usado pelo teclado
  } else if (modo === "aberta") {
    await minimizar();
  } else {
    await abrir();
    janela.focar();
  }
}

// Ao iniciar, registra o atalho que o usuário escolheu (o Python começa com o padrão).
janela.quandoPronto(async () => {
  if (!(await janela.definirAtalho(config().atalho))) avisarAtalhoOcupado();
});

// atalho.py chama numdex.alternar() via evaluate_js quando a combinação é apertada.
window.numdex = { abrir, fechar, minimizar, restaurar, alternar };
