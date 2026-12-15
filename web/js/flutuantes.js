// flutuantes.js — a telinha "viva" da capa fechada (passo 5).
//
// Dois trabalhos:
//
// (1) FÍSICA da flutuação (este arquivo, a cada quadro): cada símbolo é uma "bolinha" que
//     viaja pela telinha INTEIRA em arcos aleatórios e ricocheteia nas bordas (os símbolos
//     atravessam uns aos outros: só as bordas da telinha colidem). O clique no
//     LED dá um "peteleco": cada símbolo recebe um empurrão (velocidade e giro) em direção
//     aleatória, e o atrito faz tudo voltar ao ritmo calmo. Não existe "troca de animação",
//     então não há salto nem travadinha: a velocidade só muda aos poucos.
//     O JS escreve só 3 variáveis CSS por símbolo (--cx --cy --rot); o CSS (telas.css)
//     monta o transform com elas.
//
// (2) ESTADOS (data-tela no .lcd-capa), animados pelo CSS a partir de onde cada símbolo está:
//
//   flutuando  -> estado calmo: a física roda
//   vibrando   -> segurando o LED: a física pausa e os símbolos vibram (cada vez mais forte)
//   explodindo -> 3 s segurando: voam para fora da tela e somem
//   entrando   -> números novos entram (em lugares sorteados) e voltam a flutuar

import { modoAtual, ocupado } from "./estado.js";
import { reduzido } from "./movimento.js";

const T_CLIQUE = 400;     // soltar antes disso = clique rápido (peteleco)
const T_SEGURAR = 3000;   // segurando até aqui = explode
const T_EXPLOSAO = 700;   // combina com a animação "explode" em telas.css
const T_ENTRADA = 1000;   // tempo para todos os números novos entrarem

const lcd = document.querySelector(".lcd-capa");
const led = document.querySelector("button.moldura-led");
const simbolos = [...lcd.querySelectorAll(".flutuante")];

const sortear = (min, max) => min + Math.random() * (max - min);

// ---------------------------------------------------------------- física da flutuação

const CRUZEIRO = [42, 72];       // velocidade calma (px/s), sorteada por símbolo
const CURVA_MAX = 3;             // o quanto o rumo pode virar por segundo (rad/s) rumo ao destino
const CHEGOU = 22;               // a que distância (px) do destino ele conta como "chegou"
const ATRITO = 1.4;              // por segundo: quão rápido um peteleco volta ao ritmo calmo
const MOLA = 90, AMORTECEDOR = 7;   // o giro do peteleco "balança" e assenta na posição de pé

// Um corpo por símbolo. x/y = canto superior esquerdo DENTRO da telinha (px).
// casa = onde o CSS põe o símbolo sem transform (left/top); translate = (x,y) - casa.
const corpos = simbolos.map((el) => ({
  el,
  casa: { x: el.offsetLeft, y: el.offsetTop },
  x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight,
  vx: 0, vy: 0,
  cruzeiro: sortear(...CRUZEIRO),
  alvo: { x: 0, y: 0 },                // destino sorteado: o símbolo curva até lá e então sorteia outro
  inclinacao: parseFloat(el.style.getPropertyValue("--rot")) || 0,
  fase: sortear(0, Math.PI * 2), velFase: sortear(0.6, 1.4),   // balanço calmo da inclinação
  giro: 0, vgiro: 0,                   // giro extra (só o peteleco mexe nele)
}));

/** Aponta o corpo numa direção aleatória, na velocidade calma. */
function novoRumo(c) {
  const angulo = sortear(0, Math.PI * 2);
  c.vx = Math.cos(angulo) * c.cruzeiro;
  c.vy = Math.sin(angulo) * c.cruzeiro;
  novoAlvo(c);
}

/**
 * Sorteia um destino em qualquer ponto da telinha: é isso que faz cada símbolo viajar por ela
 * toda. Destinos muito perto são descartados (tenta até 6 vezes): um destino colado no símbolo
 * ficaria dentro do círculo da curva e ele ficaria dando voltas em vez de viajar.
 */
function novoAlvo(c) {
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    c.alvo.x = sortear(0, Math.max(0, lcd.clientWidth - c.w));
    c.alvo.y = sortear(0, Math.max(0, lcd.clientHeight - c.h));
    if (Math.hypot(c.alvo.x - c.x, c.alvo.y - c.y) > 80) return;
  }
}

/** Escreve a posição nas variáveis CSS (o transform é montado em telas.css). */
function escrever(c) {
  const rot = c.inclinacao + 9 * Math.sin(c.fase) + c.giro;
  c.el.style.setProperty("--cx", `${(c.x - c.casa.x).toFixed(1)}px`);
  c.el.style.setProperty("--cy", `${(c.y - c.casa.y).toFixed(1)}px`);
  c.el.style.setProperty("--rot", `${rot.toFixed(1)}deg`);
}

/** Avança a física `dt` segundos. */
function passo(dt) {
  const largura = lcd.clientWidth;
  const altura = lcd.clientHeight;

  for (const c of corpos) {
    // 1. Rumo: gira a velocidade na direção do destino (no máximo CURVA_MAX rad/s, para fazer
    //    uma curva suave e não uma virada brusca). Chegou perto? Sorteia outro destino.
    const paraAlvoX = c.alvo.x - c.x;
    const paraAlvoY = c.alvo.y - c.y;
    if (Math.hypot(paraAlvoX, paraAlvoY) < CHEGOU) novoAlvo(c);
    let erro = Math.atan2(paraAlvoY, paraAlvoX) - Math.atan2(c.vy, c.vx);
    erro = Math.atan2(Math.sin(erro), Math.cos(erro));   // põe o ângulo entre -180° e 180° (o caminho curto)
    const virar = Math.max(-CURVA_MAX * dt, Math.min(CURVA_MAX * dt, erro));
    const cos = Math.cos(virar), sen = Math.sin(virar);
    [c.vx, c.vy] = [c.vx * cos - c.vy * sen, c.vx * sen + c.vy * cos];

    // 2. Atrito: a velocidade volta devagar à velocidade calma (exp = decaimento suave,
    //    igual para qualquer taxa de quadros). É isso que "desfaz" o peteleco aos poucos.
    const v = Math.hypot(c.vx, c.vy) || 1;
    const alvo = c.cruzeiro + (v - c.cruzeiro) * Math.exp(-ATRITO * dt);
    c.vx *= alvo / v;
    c.vy *= alvo / v;

    // 3. Anda e ricocheteia nas bordas da telinha.
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.x < 0) { c.x = 0; c.vx = Math.abs(c.vx); }
    else if (c.x > largura - c.w) { c.x = Math.max(0, largura - c.w); c.vx = -Math.abs(c.vx); }
    if (c.y < 0) { c.y = 0; c.vy = Math.abs(c.vy); }
    else if (c.y > altura - c.h) { c.y = Math.max(0, altura - c.h); c.vy = -Math.abs(c.vy); }

    // 4. Inclinação: balanço calmo + giro do peteleco (uma mola o puxa de volta para "de pé",
    //    ao múltiplo de 360° mais próximo, e o amortecedor acalma o balanço).
    c.fase += c.velFase * dt;
    const desvio = c.giro - 360 * Math.round(c.giro / 360);
    c.vgiro += (-MOLA * desvio - AMORTECEDOR * c.vgiro) * dt;
    c.giro += c.vgiro * dt;

    escrever(c);
  }
}

/**
 * PETELECO: cada símbolo é arremessado numa direção aleatória (e ganha um giro). Os
 * empurrões saem com poucos milissegundos de diferença, como uma onda, e não todos no mesmo quadro.
 */
function peteleco() {
  for (const c of corpos) {
    setTimeout(() => {
      const angulo = sortear(0, Math.PI * 2);
      const forca = sortear(200, 420);
      c.vx = Math.cos(angulo) * forca;
      c.vy = Math.sin(angulo) * forca;
      c.vgiro += (Math.random() < 0.5 ? -1 : 1) * sortear(300, 800);
    }, sortear(0, 140));
  }
}

// Quadros por segundo no passeio calmo. Medido no .exe: na janela transparente do app, cada
// quadro que muda a tela custa CPU/GPU (a 60 q/s a capa fechada gastava ~20% de um núcleo,
// quase tudo nisto). Os símbolos andam 42–72 px/s: a 30 q/s dão ≤ 2,4 px por quadro, e o olho
// não percebe a diferença. Já o peteleco (até 420 px/s) e o giro pedem os 60 q/s.
const INTERVALO_CALMO = 1000 / 30;

/** Algum símbolo está rápido, girando ou ainda assentando de um peteleco? Então precisa de 60 q/s. */
function agitado() {
  return corpos.some(
    (c) =>
      Math.hypot(c.vx, c.vy) > c.cruzeiro * 1.5 ||
      Math.abs(c.vgiro) > 20 ||
      Math.abs(c.giro - 360 * Math.round(c.giro / 360)) > 2,
  );
}

// Laço de animação: roda sempre, mas só mexe nos símbolos quando a telinha está "flutuando",
// a capa está fechada e o movimento não foi reduzido. `dt` é limitado para que, depois de
// uma pausa (janela escondida), os símbolos não "pulem". Um quadro que não faz nada (return
// cedo) não repinta a tela, então não custa quase nada.
let ultimoQuadro = performance.now();
function quadro(agora) {
  requestAnimationFrame(quadro);
  const ativo = lcd.dataset.tela === "flutuando" && modoAtual() === "fechada" && !reduzido();
  const decorrido = agora - ultimoQuadro;
  // Calmo: pula o quadro se ainda não passou 1/30 s (folga de 4 ms para a irregularidade dos quadros).
  if (ativo && decorrido < INTERVALO_CALMO - 4 && !agitado()) return;
  ultimoQuadro = agora;
  if (ativo) passo(Math.min(0.05, decorrido / 1000));
}

// ---------------------------------------------------------------- sorteios

/** Fase da vibração (cada símbolo vibra "fora de compasso" dos outros). */
function sortearFase(simbolo) {
  simbolo.style.setProperty("--delay", `${(-sortear(0, 6)).toFixed(2)}s`);
}

/**
 * Direção da explosão: a bomba está no CENTRO da telinha, então cada símbolo é
 * empurrado para longe do centro, na linha que liga o centro até ele
 * (com um pouco de aleatoriedade, para não parecer uma régua).
 * --dx/--dy são para onde ele chega ao fim: longe o bastante para sair da tela.
 */
function sortearDirecao(simbolo, i) {
  const c = corpos[i];   // onde o símbolo está AGORA (a física já o moveu)
  const dx = c.x + c.w / 2 - lcd.clientWidth / 2;
  const dy = c.y + c.h / 2 - lcd.clientHeight / 2;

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
    const dois = corpos[i].casa.x <= 62 && Math.random() < 0.4;
    return dois ? `${1 + Math.floor(Math.random() * 9)}${digito()}` : String(digito());
  });
}

/** Texto novo, em lugares sorteados da telinha e já com um rumo. Quem anima a entrada é o CSS. */
function sortearNovosSimbolos() {
  const conteudo = sortearConteudo();
  corpos.forEach((c, i) => {
    c.el.textContent = conteudo[i];
    c.w = c.el.offsetWidth;   // o texto novo pode ter outra largura
    c.h = c.el.offsetHeight;
    c.x = sortear(0, Math.max(0, lcd.clientWidth - c.w));
    c.y = sortear(0, Math.max(0, lcd.clientHeight - c.h));
    c.inclinacao = sortear(-14, 14);
    c.giro = c.vgiro = 0;
    novoRumo(c);
    escrever(c);
    sortearFase(c.el);
    c.el.style.setProperty("--i", i);   // ordem de entrada (um depois do outro)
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
  modoAtual() === "fechada" && !ocupado() && ["flutuando", "vibrando"].includes(lcd.dataset.tela);

function agitar() {
  cancelarTemporizadores();
  definirTela("flutuando");
  peteleco();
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
    agitar();                      // clique rápido: peteleco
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

corpos.forEach((c, i) => {
  novoRumo(c);
  escrever(c);
  sortearFase(c.el);
  c.el.style.setProperty("--i", i);
});
definirTela("flutuando");
requestAnimationFrame(quadro);

// As medidas dos símbolos dependem da fonte; refaz quando ela terminar de carregar.
document.fonts?.ready.then(() => {
  for (const c of corpos) {
    c.w = c.el.offsetWidth;
    c.h = c.el.offsetHeight;
  }
});
