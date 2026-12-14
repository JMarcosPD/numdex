// movimento.js — decide se as animações grandes devem ser reduzidas.
//
// Regra do projeto: respeitar `prefers-reduced-motion` (configuração do sistema:
// no Windows, "Mostrar animações no Windows" desligado = movimento reduzido).
// Mas isso é fácil de ter ligado sem saber, e o app inteiro parece "parado".
// Por isso existe um jeito de forçar as animações:
//   index.html?movimento=1   -> sempre com animações (fica salvo no localStorage)
//   index.html?movimento=0   -> volta a obedecer o sistema
//
// O resultado vira o atributo <html data-reduzir>, que o CSS usa no lugar da
// @media (assim o CSS e o JS sempre concordam sobre estar reduzido ou não).

const CHAVE = "numdex.movimento";
const consulta = window.matchMedia("(prefers-reduced-motion: reduce)");

function lerPreferencia() {
  const param = new URLSearchParams(location.search).get("movimento");
  try {
    if (param === "1") localStorage.setItem(CHAVE, "total");
    if (param === "0") localStorage.removeItem(CHAVE);
    return localStorage.getItem(CHAVE);
  } catch {
    return param === "1" ? "total" : null;   // localStorage indisponível: usa só a URL
  }
}

let forcado = lerPreferencia() === "total";

export const movimentoForcado = () => forcado;
export const reduzido = () => !forcado && consulta.matches;

/** Usado pelo menu de configurações: true = sempre animar, false = obedecer o sistema. */
export function forcarMovimento(sim) {
  forcado = sim;
  try {
    if (sim) localStorage.setItem(CHAVE, "total");
    else localStorage.removeItem(CHAVE);
  } catch {
    // sem localStorage: vale só até fechar
  }
  aplicar();
}

function aplicar() {
  document.documentElement.toggleAttribute("data-reduzir", reduzido());
}

consulta.addEventListener("change", aplicar);
aplicar();
