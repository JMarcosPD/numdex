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

/** Direção da explosão: um ângulo qualquer, longe o bastante para sair da telinha. */
function sortearDirecao(simbolo) {
  const angulo = sortear(0, Math.PI * 2);
  const distancia = sortear(220, 320);
  simbolo.style.setProperty("--dx", `${Math.round(Math.cos(angulo) * distancia)}px`);
  simbolo.style.setProperty("--dy", `${Math.round(Math.sin(angulo) * distancia)}px`);
}

/** Números novos. Símbolos mais à direita ficam com um dígito só (senão passariam da borda). */
function sortearNumeros() {
  simbolos.forEach((simbolo, i) => {
    const cabeDois = posicoes[i].x <= 62;
    const dois = cabeDois && Math.random() < 0.35;
    const digito = () => Math.floor(Math.random() * 10);
    simbolo.textContent = dois ? `${1 + Math.floor(Math.random() * 9)}${digito()}` : String(digito());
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

  definirTela("explodindo");
  agendar(() => {
    sortearNumeros();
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
