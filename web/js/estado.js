// estado.js — máquina de estados da concha: fechada ⇄ aberta (⇄ minimizada, passo 6).
//
// Por que "máquina de estados"? A concha está sempre em UM estado, e só certas
// transições são permitidas (não dá para abrir uma concha que já está aberta).
// O JS só troca atributos no elemento raiz; quem anima é o CSS:
//   data-modo     = fechada | aberta | minimizada   (o estado)
//   data-fase     = destravando | girando | ligando (em qual etapa da animação estamos)
//   data-animando = "sim" durante qualquer transição (a UI ignora cliques)

import * as janela from "./janela.js";

const dex = document.getElementById("dex");
const capa = dex.querySelector(".capa");

const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");

// Tempos (ms). Devem combinar com --t-giro e as animações em dex.css.
const T_DESTRAVAR = 450;
const T_GIRO = 900;
const T_REDUZIDO = 250;   // com movimento reduzido, o giro vira um fade curto
const T_LIGAR = 1100;

const espera = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Espera a capa terminar de girar (evento transitionend, com rede de segurança). */
function esperarGiro() {
  if (reduzirMovimento.matches) return espera(T_REDUZIDO);

  return new Promise((resolve) => {
    let resolvido = false;
    const terminar = () => {
      if (resolvido) return;
      resolvido = true;
      capa.removeEventListener("transitionend", aoTerminar);
      resolve();
    };
    // transitionend também "sobe" das transições de filhos: filtramos só o giro da capa.
    const aoTerminar = (e) => {
      if (e.target === capa && e.propertyName === "transform") terminar();
    };
    capa.addEventListener("transitionend", aoTerminar);
    setTimeout(terminar, T_GIRO + 400); // se o evento nunca vier, não trava a UI
  });
}

export const modoAtual = () => dex.dataset.modo;
export const ocupado = () => dex.dataset.animando === "sim";

function iniciarTransicao() {
  dex.dataset.animando = "sim";
}

function terminarTransicao() {
  delete dex.dataset.fase;
  delete dex.dataset.animando;
}

export async function abrir() {
  if (modoAtual() !== "fechada" || ocupado()) return;
  iniciarTransicao();
  try {
    // 1. O botão afunda, o LED pisca e a capa "destrava". Enquanto isso a janela
    //    do SO cresce para a esquerda (a área nova é transparente).
    dex.dataset.fase = "destravando";
    await Promise.all([janela.crescerParaAberta(), espera(T_DESTRAVAR)]);

    // 2. A capa gira (o CSS faz tudo a partir de data-modo).
    dex.dataset.modo = "aberta";
    dex.dataset.fase = "girando";
    await esperarGiro();

    // 3. As duas telas ligam (flicker + boot).
    dex.dataset.fase = "ligando";
    await espera(T_LIGAR);
  } finally {
    terminarTransicao();
  }
}

export async function fechar() {
  if (modoAtual() !== "aberta" || ocupado()) return;
  iniciarTransicao();
  try {
    // Animação inversa. A janela só encolhe DEPOIS que a capa termina de girar;
    // se encolhesse antes, cortaria a capa no meio do movimento.
    dex.dataset.modo = "fechada";
    dex.dataset.fase = "girando";
    await esperarGiro();
    await janela.encolherParaFechada();
  } finally {
    terminarTransicao();
  }
}

export function alternar() {
  return modoAtual() === "aberta" ? fechar() : abrir();
}
