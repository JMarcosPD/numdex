// aba.js — modo MINIMIZADO: a concha vira uma pílula na borda esquerda da tela.
//
// Sequência de minimizar (a concha já está fechada):
//   1. a janela do SO vira um "PALCO": cresce até cobrir o caminho inteiro da concha
//      (a área extra é transparente e a concha continua exatamente no mesmo lugar da tela)
//   2. a concha DESLIZA até a borda esquerda, com uma leve inclinação
//   3. ao encostar, ela SE ESPREME até ficar do tamanho da pílula
//   4. a pílula (um <button>) assume o lugar e a janela encolhe até o tamanho da aba
// Restaurar é o caminho inverso, com "overshoot" no fim.
//
// Por que o palco? A janela do SO é um retângulo e não acompanha o CSS: se a concha
// saísse do retângulo, seria cortada. Daí a janela crescer ANTES e encolher DEPOIS.

import { config, definir, aoMudar } from "./config.js";
import { espera, fechar, iniciarTransicao, modoAtual, ocupado, terminarTransicao } from "./estado.js";
import * as janela from "./janela.js";
import { reduzido } from "./movimento.js";
import { ultimoResultado } from "./ui.js";

const palco = document.querySelector(".palco");
const dex = document.getElementById("dex");
const aba = document.getElementById("aba");
const abaLcd = aba.querySelector(".aba-lcd");

const CONCHA = { largura: 300, altura: 500, margem: 30 };   // faces de 300x500, 30 px de margem na janela
const JANELA_FECHADA = { largura: 360, altura: 560 };
const PILULA = { largura: 14, altura: 70 };
const LARGURA_ABA_EXPANDIDA = 172;                           // janela da aba com a "ilha" aberta
const T_ANIM = { desliza: 700, espreme: 380, estica: 380 };  // combinam com aba.css

const limitar = (valor, minimo, maximo) => Math.min(Math.max(valor, minimo), Math.max(minimo, maximo));

/** Onde a janela estava quando a concha foi minimizada (para voltar ao mesmo lugar). */
let origem = null;

// ---------------------------------------------------------------- utilidades

function definirVars(vars) {
  for (const [nome, valor] of Object.entries(vars)) dex.style.setProperty(nome, `${valor}px`);
}

function limparPalco() {
  delete palco.dataset.livre;
  for (const v of ["--px", "--py", "--tx", "--ty"]) dex.style.removeProperty(v);
  dex.style.removeProperty("--sx");
  dex.style.removeProperty("--sy");
}

/** Espera uma animação CSS do .dex terminar (com rede de segurança, como em estado.js). */
function esperarAnimacao(nome, duracao) {
  if (reduzido()) return espera(200);
  return new Promise((resolve) => {
    let feito = false;
    const terminar = () => {
      if (feito) return;
      feito = true;
      dex.removeEventListener("animationend", aoTerminar);
      resolve();
    };
    const aoTerminar = (e) => {
      if (e.target === dex && e.animationName === nome) terminar();
    };
    dex.addEventListener("animationend", aoTerminar);
    setTimeout(terminar, duracao + 400);
  });
}

/** Retângulo (em pixels de TELA) onde a pílula fica, dada a posição da aba (em %) na borda. */
function retanguloDaAba(area) {
  const centro = area.y + (area.altura * config().pos) / 100;
  const topoJanela = limitar(centro - janela.ABA.altura / 2, area.y, area.y + area.altura - janela.ABA.altura);
  return {
    janelaX: area.x,
    janelaY: Math.round(topoJanela),
    pilulaX: area.x,
    pilulaY: Math.round(topoJanela) + janela.ABA.pilulaTopo,
  };
}

/** Posiciona a pílula (relativo ao canto superior esquerdo da janela). */
function posicionarAba(x, y) {
  aba.style.setProperty("--aba-x", `${x}px`);
  aba.style.setProperty("--aba-y", `${y}px`);
}

// ---------------------------------------------------------------- minimizar

export async function minimizar() {
  if (ocupado() || modoAtual() === "minimizada") return;
  if (modoAtual() === "aberta") await fechar();   // "fecha como um livro" primeiro
  if (!config().abaAtiva) return;                 // sem aba: minimizar só fecha a capa
  if (modoAtual() !== "fechada" || ocupado()) return;

  iniciarTransicao();
  try {
    const { janela: jan, area } = await janela.geometria();
    const concha = dex.getBoundingClientRect();
    // Concha em pixels de TELA = posição da janela + posição dentro da janela.
    const conchaX = jan.x + concha.left;
    const conchaY = jan.y + concha.top;
    origem = { x: jan.x, y: jan.y };

    const alvo = retanguloDaAba(area);

    // 1. PALCO: a janela cobre do alvo até onde a concha está (a concha não pode sair dela).
    const palcoE = Math.min(alvo.janelaX, jan.x);
    const palcoT = Math.min(alvo.janelaY, jan.y);
    const palcoD = Math.max(alvo.janelaX + janela.ABA.largura, jan.x + jan.largura);
    const palcoB = Math.max(alvo.janelaY + janela.ABA.altura, jan.y + jan.altura);
    await janela.definirRetangulo(palcoE, palcoT, palcoD - palcoE, palcoB - palcoT);
    await janela.esperarTamanho(palcoD - palcoE, palcoB - palcoT);

    // A partir daqui a concha é posicionada de forma absoluta dentro do palco.
    palco.dataset.livre = "sim";
    definirVars({
      "--px": conchaX - palcoE,
      "--py": conchaY - palcoT,
      // Para onde ela vai: borda esquerda da tela, na altura da pílula.
      "--tx": alvo.pilulaX - conchaX,
      "--ty": alvo.pilulaY + PILULA.altura / 2 - (conchaY + concha.height / 2),
    });
    dex.style.setProperty("--sx", PILULA.largura / concha.width);
    dex.style.setProperty("--sy", PILULA.altura / concha.height);
    posicionarAba(alvo.pilulaX - palcoE, alvo.pilulaY - palcoT);

    // 2. desliza   3. se espreme
    dex.dataset.fase = "min-desliza";
    await esperarAnimacao("min-desliza", T_ANIM.desliza);
    dex.dataset.fase = "min-espreme";
    await esperarAnimacao("min-espreme", T_ANIM.espreme);

    // 4. A pílula assume e a janela encolhe até o tamanho da aba.
    dex.dataset.modo = "minimizada";
    delete dex.dataset.fase;
    atualizarTextoDaAba();
    const nova = await janela.definirRetangulo(alvo.janelaX, alvo.janelaY, janela.ABA.largura, janela.ABA.altura);
    await janela.esperarTamanho(janela.ABA.largura, janela.ABA.altura);
    limparPalco();
    posicionarAba(alvo.pilulaX - nova.x, alvo.pilulaY - nova.y);
  } finally {
    terminarTransicao();
  }
}

// ---------------------------------------------------------------- restaurar

export async function restaurar() {
  if (ocupado() || modoAtual() !== "minimizada") return;
  iniciarTransicao();
  try {
    await recolherIlha();
    const { janela: jan, area } = await janela.geometria();
    const pilulaX = jan.x + aba.getBoundingClientRect().left;
    const pilulaY = jan.y + aba.getBoundingClientRect().top;

    // Destino: onde a janela estava (ou um lugar razoável perto da aba, se não sabemos).
    const padrao = { x: area.x + 80, y: pilulaY + PILULA.altura / 2 - JANELA_FECHADA.altura / 2 };
    const destino = {
      x: limitar((origem ?? padrao).x, area.x, area.x + area.largura - JANELA_FECHADA.largura),
      y: limitar((origem ?? padrao).y, area.y, area.y + area.altura - JANELA_FECHADA.altura),
    };
    // Concha no destino, em pixels de tela. No navegador ela fica encostada na direita.
    const conchaX = janela.ehDesktop() ? destino.x + CONCHA.margem : window.innerWidth - JANELA_FECHADA.largura + CONCHA.margem;
    const conchaY = janela.ehDesktop() ? destino.y + CONCHA.margem : CONCHA.margem;

    // 1. PALCO (cobre a aba e o destino)
    const palcoE = Math.min(jan.x, destino.x);
    const palcoT = Math.min(jan.y, destino.y);
    const palcoD = Math.max(jan.x + jan.largura, destino.x + JANELA_FECHADA.largura);
    const palcoB = Math.max(jan.y + jan.altura, destino.y + JANELA_FECHADA.altura);
    await janela.definirRetangulo(palcoE, palcoT, palcoD - palcoE, palcoB - palcoT);
    await janela.esperarTamanho(palcoD - palcoE, palcoB - palcoT);

    palco.dataset.livre = "sim";
    definirVars({
      "--px": conchaX - palcoE,
      "--py": conchaY - palcoT,
      "--tx": pilulaX - conchaX,
      "--ty": pilulaY + PILULA.altura / 2 - (conchaY + CONCHA.altura / 2),
    });
    dex.style.setProperty("--sx", PILULA.largura / CONCHA.largura);
    dex.style.setProperty("--sy", PILULA.altura / CONCHA.altura);
    posicionarAba(pilulaX - palcoE, pilulaY - palcoT);

    // 2. a concha aparece espremida no lugar da pílula...  3. estica...  4. desliza até o destino
    dex.dataset.modo = "fechada";
    dex.dataset.fase = "res-estica";
    await esperarAnimacao("res-estica", T_ANIM.estica);
    dex.dataset.fase = "res-desliza";
    await esperarAnimacao("res-desliza", T_ANIM.desliza);

    // 5. Volta ao layout normal (concha à direita da janela) e a janela encolhe.
    delete dex.dataset.fase;
    limparPalco();
    await janela.definirRetangulo(destino.x, destino.y, JANELA_FECHADA.largura, JANELA_FECHADA.altura);
    origem = null;
  } finally {
    terminarTransicao();
    reiniciarRelogio();   // voltou a ser usada: recomeça a contagem do auto-minimizar
  }
}

// ---------------------------------------------------------------- texto, hover ("ilha") e arrasto

function atualizarTextoDaAba() {
  abaLcd.textContent = config().mostrarResultado ? ultimoResultado() || "0" : "NUMDEX";
}

let ilhaAberta = false;
let arrastando = false;

async function expandirIlha() {
  if (ilhaAberta || arrastando || modoAtual() !== "minimizada" || ocupado()) return;
  ilhaAberta = true;
  atualizarTextoDaAba();
  await janela.redimensionarAba(LARGURA_ABA_EXPANDIDA);   // a janela cresce primeiro...
  if (ilhaAberta) aba.classList.add("expandida");         // ...e então a pílula "abre"
}

async function recolherIlha() {
  if (!ilhaAberta) return;
  ilhaAberta = false;
  aba.classList.remove("expandida");
  await espera(reduzido() ? 0 : 200);                     // espera a pílula fechar antes de encolher a janela
  if (!ilhaAberta && modoAtual() === "minimizada") await janela.redimensionarAba(janela.ABA.largura);
}

aba.addEventListener("pointerenter", expandirIlha);
aba.addEventListener("pointerleave", () => {
  if (!arrastando) recolherIlha();
});
aba.addEventListener("focus", expandirIlha);
aba.addEventListener("blur", recolherIlha);

// Arrastar: só para cima e para baixo, ao longo da borda. Soltar sem ter arrastado = clique (restaurar).
let toque = null;
let pedido = null;   // último topo pedido; evita enfileirar centenas de chamadas ao Python
let enviando = false;

aba.addEventListener("pointerdown", (e) => {
  if (modoAtual() !== "minimizada" || ocupado()) return;
  aba.setPointerCapture(e.pointerId);
  // O toque nasce já, para um clique rápido (soltar antes da geometria chegar) não se perder.
  const novo = { inicioY: e.screenY, moveu: false, geo: null };
  toque = novo;
  janela.geometria().then(({ janela: jan, area }) => {
    novo.geo = { janelaY: jan.y, janelaX: jan.x, area };
  });
});

aba.addEventListener("pointermove", (e) => {
  if (!toque || !toque.geo) return;
  const delta = e.screenY - toque.inicioY;
  if (!toque.moveu && Math.abs(delta) < 4) return;   // tremidinha de mão não é arrasto
  toque.moveu = true;
  arrastando = true;
  const { area, janelaY } = toque.geo;
  pedido = Math.round(limitar(janelaY + delta, area.y, area.y + area.altura - janela.ABA.altura));
  enviarPosicao();
});

async function enviarPosicao() {
  if (enviando) return;   // já tem uma chamada em andamento: ela pega o valor mais novo ao terminar
  enviando = true;
  while (pedido !== null) {
    const topo = pedido;
    pedido = null;
    if (janela.ehDesktop()) await janela.mover(toque.geo.janelaX, topo);
    else posicionarAba(0, topo + janela.ABA.pilulaTopo);   // no navegador a "janela" é a página
    if (toque) toque.ultimoTopo = topo;
  }
  enviando = false;
}

async function soltar() {
  if (!toque) return;
  const { moveu, geo, ultimoTopo } = toque;
  toque = null;
  if (moveu) {
    const area = geo.area;
    // Salva a posição (em % da altura útil) para a próxima vez.
    const centro = (ultimoTopo ?? 0) + janela.ABA.altura / 2 - area.y;
    definir("pos", Math.round(limitar((centro / area.altura) * 100, 0, 100) * 10) / 10);
    arrastando = false;
  } else {
    await restaurar();
  }
}

aba.addEventListener("pointerup", soltar);
aba.addEventListener("pointercancel", () => {
  toque = null;
  arrastando = false;
});

// Teclado: Enter/Espaço na aba focada restaura (o navegador dispara "click" com detail = 0).
aba.addEventListener("click", (e) => {
  if (e.detail === 0) restaurar();
});

// O último resultado na aba acompanha as configurações.
aoMudar(atualizarTextoDaAba);

// ---------------------------------------------------------------- auto-minimizar

let temporizadorOcioso = 0;

/** Zera o relógio a cada uso. Passando autoMin segundos sem mexer em nada, minimiza. */
function reiniciarRelogio() {
  clearTimeout(temporizadorOcioso);
  const segundos = config().autoMin;
  if (!segundos || modoAtual() === "minimizada") return;
  temporizadorOcioso = setTimeout(async () => {
    if (ocupado()) return reiniciarRelogio();   // no meio de uma animação: tenta de novo depois
    await minimizar();
  }, segundos * 1000);
}

for (const evento of ["pointerdown", "pointermove", "keydown", "wheel"]) {
  document.addEventListener(evento, reiniciarRelogio, { passive: true });
}
aoMudar((chave) => {
  if (chave === "autoMin") reiniciarRelogio();
});
reiniciarRelogio();
