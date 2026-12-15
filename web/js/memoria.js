// memoria.js — "economia de RAM": pede ao WebView2 para usar menos memória quando o app está parado.
//
// Por quê? Medido no app: com a aba minimizada o renderer do WebView2 ocupa ~47 MB; pedindo o
// nível de memória "baixo" (API oficial da Microsoft, CoreWebView2.MemoryUsageTargetLevel) ele
// cai para ~5–8 MB, e o JS continua rodando e a janela continua visível. Nada se perde: se o
// usuário mexer, voltamos ao "normal" na hora e o Windows traz as páginas de volta sob demanda.
//
// Regras:
//   - Qualquer atividade (mouse, teclado, ou o app mudar de estado: abrir, fechar, minimizar,
//     restaurar, inclusive pelo atalho global) -> nível "normal" e recomeça a contagem.
//   - Passado um tempo sem atividade -> nível "baixo". Minimizado, o tempo é curto (a aba é
//     só um LED esperando); com a concha fechada ou aberta, é mais longo.
//   - Só existe no app de desktop (janela.memoria é um no-op no navegador).
//   - O nível "baixo" NÃO volta sozinho ao normal: por isso toda atividade chama "normal".

import { aoMudar, config } from "./config.js";
import * as janela from "./janela.js";

const dex = document.getElementById("dex");

const ESPERA_MINIMIZADA = 3000;   // ms parado até pedir menos memória, com a aba minimizada
const ESPERA_PARADO = 30000;      // idem, com a concha fechada ou aberta

let nivel = "normal";             // o último nível que o WebView2 CONFIRMOU
let relogio = 0;
let fila = Promise.resolve();     // pedidos em ordem: um "baixo" lento nunca passa na frente de um "normal"

/** Pede o nível ao WebView2. Só muda `nivel` se o pedido foi aplicado (o pywebview pode não estar pronto ainda). */
function pedir(novo) {
  fila = fila.then(async () => {
    if (novo === nivel) return;
    if (await janela.memoria(novo)) nivel = novo;
  });
}

function armar() {
  clearTimeout(relogio);
  if (!config().economiaRam) return;
  const espera = dex.dataset.modo === "minimizada" ? ESPERA_MINIMIZADA : ESPERA_PARADO;
  relogio = setTimeout(() => pedir("baixo"), espera);
}

/** Houve atividade: volta ao normal e recomeça a contagem. */
function atividade() {
  pedir("normal");
  armar();
}

for (const evento of ["pointerdown", "pointermove", "keydown", "wheel"]) {
  window.addEventListener(evento, atividade, { passive: true, capture: true });
}

// O app mudou de estado (abrir/fechar/minimizar/restaurar, pelo mouse ou pelo atalho global).
new MutationObserver(atividade).observe(dex, { attributes: true, attributeFilter: ["data-modo", "data-fase", "data-animando"] });

// A opção do ⚙ foi ligada/desligada.
aoMudar((chave) => {
  if (chave !== "economiaRam") return;
  if (config().economiaRam) armar();
  else {
    clearTimeout(relogio);
    pedir("normal");
  }
});

armar();
