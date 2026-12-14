// flutuantes.js — a telinha "viva" da capa fechada (passo 5).
//
// O JS só faz duas coisas: (1) sorteia as variáveis CSS de cada símbolo
// (--dur --delay --dx --dy --rot) e (2) troca data-tela no .lcd-capa:
//
//   flutuando  -> estado calmo (símbolos à deriva, devagar)
//   agitado    -> clique rápido: agitam e aceleram por ~2,5 s
//   vibrando   -> segurando o LED: param e vibram (cada vez mais forte)
//   explodindo -> 3 s segurando: voam para fora da tela e somem
//   entrando   -> números novos entram e voltam a flutuar
//
// Quem anima cada estado é o CSS (telas.css), a partir das variáveis de cada símbolo.

import { modoAtual, ocupado } from "./estado.js";

const T_CLIQUE = 400;     // soltar antes disso = clique rápido
const T_SEGURAR = 3000;   // segurando até aqui = explode
const T_AGITADO = 2500;
const T_EXPLOSAO = 700;   // combina com a animação "explode" em telas.css
const T_ENTRADA = 1000;   // tempo para todos os números novos entrarem

const lcd = document.querySelector(".lcd-capa");
const led = document.querySelector("button.moldura-led");
const simbolos = [...lcd.querySelectorAll(".flutuante")];

// Os pontos de partida (--x, --y) vêm do HTML; guardamos para sortear só o resto.
const posicoes = simbolos.map((s) => ({
  x: parseFloat(s.style.getPropertyValue("--x")),
  y: parseFloat(s.style.getPropertyValue("--y")),
}));

const sortear = (min, max) => min + Math.random() * (max - min);

// ---------------------------------------------------------------- sorteios

/** Velocidade e fase da flutuação. Fase negativa = já começa "no meio" do movimento. */
function sortearMovimento(simbolo) {
  simbolo.style.setProperty("--dur", `${sortear(5, 9).toFixed(2)}s`);
  simbolo.style.setProperty("--delay", `${(-sortear(0, 6)).toFixed(2)}s`);
  sortearRotacao(simbolo);
}

function sortearRotacao(simbolo) {
  simbolo.style.setProperty("--rot", `${Math.round(sortear(-14, 14))}deg`);
}

/**
 * Direção da explosão: a bomba está no CENTRO da telinha, então cada símbolo é
 * empurrado para longe do centro, na linha que liga o centro até ele
 * (com um pouco de aleatoriedade, para não parecer uma régua).
 * --dx/--dy são para onde ele chega ao fim: longe o bastante para sair da tela.
 */
function sortearDirecao(simbolo) {
  // offsetLeft/offsetTop = onde o símbolo está parado (a animação não altera isso)
  const dx = simbolo.offsetLeft + simbolo.offsetWidth / 2 - lcd.clientWidth / 2;
  const dy = simbolo.offsetTop + simbolo.offsetHeight / 2 - lcd.clientHeight / 2;

  // Atan2 dá o ângulo do centro até o símbolo. Se estiver bem no centro, sorteia um.
  const base = Math.hypot(dx, dy) < 4 ? sortear(0, Math.PI * 2) : Math.atan2(dy, dx);
  const angulo = base + sortear(-0.3, 0.3);
  const distancia = sortear(260, 360);

  simbolo.style.setProperty("--dx", `${Math.round(Math.cos(angulo) * distancia)}px`);
  simbolo.style.setProperty("--dy", `${Math.round(Math.sin(angulo) * distancia)}px`);
}

const SIMBOLOS_NOVOS = ["+", "−", "×", "÷", "½", "¼", "¾", "π", "√", "="];

/** Embaralha uma cópia da lista (Fisher-Yates: troca cada posição com uma sorteada). */
function embaralhar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/**
 * Conteúdo novo: metade símbolos (sem repetir) e metade números, em posições
 * misturadas. Números de dois dígitos só nas posições da esquerda (à direita
 * passariam da borda da telinha).
 */
function sortearConteudo() {
  const digito = () => Math.floor(Math.random() * 10);
  const qtdSimbolos = Math.ceil(simbolos.length / 2);
  const escolhidos = embaralhar(SIMBOLOS_NOVOS).slice(0, qtdSimbolos);
  const ehSimbolo = embaralhar(simbolos.map((_, i) => i < qtdSimbolos));

  return simbolos.map((_, i) => {
    if (ehSimbolo[i]) return escolhidos.pop();
    const dois = posicoes[i].x <= 62 && Math.random() < 0.4;
    return dois ? `${1 + Math.floor(Math.random() * 9)}${digito()}` : String(digito());
  });
}

function sortearNovosSimbolos() {
  const conteudo = sortearConteudo();
  simbolos.forEach((simbolo, i) => {
    simbolo.textContent = conteudo[i];
    sortearMovimento(simbolo);
    sortearDirecao(simbolo);
    simbolo.style.setProperty("--i", i);   // ordem de entrada (um depois do outro)
  });
}

// ---------------------------------------------------------------- estados

const definirTela = (estado) => {
  lcd.dataset.tela = estado;
};

let temporizadores = [];
const agendar = (fn, ms) => temporizadores.push(setTimeout(fn, ms));
const cancelarTemporizadores = () => {
  temporizadores.forEach(clearTimeout);
  temporizadores = [];
};

/** Só reage na capa FECHADA e quando a telinha não está no meio da explosão. */
const podeUsar = () =>
  modoAtual() === "fechada" && !ocupado() && ["flutuando", "agitado", "vibrando"].includes(lcd.dataset.tela);

function agitar() {
  cancelarTemporizadores();
  definirTela("agitado");
  agendar(() => definirTela("flutuando"), T_AGITADO);
}

function explodir() {
  segurando = false;   // o que vier depois (soltar o botão) não deve cancelar nada
  if (modoAtual() !== "fechada") return definirTela("flutuando");

  simbolos.forEach(sortearDirecao);   // recalcula a partir de onde cada um está agora
  definirTela("explodindo");
  agendar(() => {
    sortearNovosSimbolos();
    definirTela("entrando");
    agendar(() => definirTela("flutuando"), T_ENTRADA);
  }, T_EXPLOSAO);
}

// ---------------------------------------------------------------- gestos no LED

let segurando = false;
let inicioDoToque = 0;

led.addEventListener("pointerdown", (e) => {
  if (!podeUsar()) return;
  led.setPointerCapture(e.pointerId);   // continua recebendo o "soltar" mesmo se o mouse sair do LED
  cancelarTemporizadores();
  segurando = true;
  inicioDoToque = performance.now();
  agendar(() => {
    if (modoAtual() === "fechada") definirTela("vibrando");
  }, T_CLIQUE);
  agendar(explodir, T_SEGURAR);
});

function soltar(cancelado) {
  if (!segurando) return;
  segurando = false;
  cancelarTemporizadores();

  const tempo = performance.now() - inicioDoToque;
  if (!cancelado && tempo < T_CLIQUE) {
    agitar();                      // clique rápido
  } else {
    definirTela("flutuando");      // segurou, mas soltou antes de explodir: cancela
  }
}

led.addEventListener("pointerup", () => soltar(false));
led.addEventListener("pointercancel", () => soltar(true));
led.addEventListener("contextmenu", (e) => e.preventDefault());

// Teclado (Enter/Espaço no LED focado): o navegador dispara "click" com detail = 0.
// Cliques do mouse já foram tratados acima, então ignoramos os que têm detail > 0.
led.addEventListener("click", (e) => {
  if (e.detail === 0 && podeUsar()) agitar();
});

// ---------------------------------------------------------------- início

simbolos.forEach((simbolo, i) => {
  sortearMovimento(simbolo);
  sortearDirecao(simbolo);
  simbolo.style.setProperty("--i", i);
});
definirTela("flutuando");
