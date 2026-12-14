// ui.js — liga os botões e o teclado físico à lógica de calculo.js e desenha o LCD.
//
// Fluxo: tecla -> aplicarTecla(estado, tecla) -> novo estado -> desenhar(estado).
// Esta é a única parte que mexe no LCD da calculadora.

import { aplicarTecla, estadoInicial } from "./calculo.js";
import { modoAtual, ocupado } from "./estado.js";

const lcd = document.querySelector(".corpo .lcd-calc");
const campoExpressao = lcd.querySelector(".lcd-expressao");
const campoResultado = lcd.querySelector(".lcd-resultado");
const indicadorFrac = [...lcd.querySelectorAll(".ind")].find((el) => el.textContent === "FRAC");
const teclas = [...document.querySelectorAll(".teclado .tecla")];

const MAX_EXPRESSAO = 20;   // caracteres que cabem no LCD; o começo da conta "rola" para fora

let estado = estadoInicial();

/** "1÷3+1÷6" -> "1 ÷ 3 + 1 ÷ 6" (espaços só para ficar legível no LCD). */
function formatarExpressao(expressao) {
  const bonita = expressao.replace(/([+−×÷])/g, " $1 ").trim();
  return bonita.length > MAX_EXPRESSAO ? "…" + bonita.slice(-(MAX_EXPRESSAO - 1)) : bonita;
}

/** Quanto mais longo o resultado, menor a fonte (CSS lê data-tam em telas.css). */
function tamanhoDoResultado(texto) {
  if (texto.length <= 7) return "normal";
  if (texto.length <= 10) return "medio";
  if (texto.length <= 15) return "pequeno";
  return "minimo";
}

function desenhar() {
  campoExpressao.textContent = formatarExpressao(estado.expressao);
  campoResultado.textContent = estado.resultado;
  campoResultado.dataset.tam = tamanhoDoResultado(estado.resultado);
  // FRAC acende quando o resultado é uma fração; SCI é do modo científico (passo 7).
  indicadorFrac.classList.toggle("ind-fraco", !estado.fracao);
}

function apertar(tecla) {
  estado = aplicarTecla(estado, tecla);
  desenhar();
}

// A tecla do botão é o próprio texto dele: "7", "÷", "⌫", "=" ...
const botaoDaTecla = new Map(teclas.map((b) => [b.textContent.trim(), b]));

for (const botao of teclas) {
  botao.addEventListener("click", () => {
    if (modoAtual() !== "aberta") return;
    apertar(botao.textContent.trim());
    botao.blur();   // senão Enter/Espaço "clicariam" no botão de novo
  });
}

// ---- Teclado físico: traduz a tecla do computador para a tecla do botão ----

const TRADUCAO = {
  "*": "×", x: "×", X: "×",
  "/": "÷",
  "-": "−",
  ",": ".",
  Enter: "=",
  Backspace: "⌫",
  Escape: "C",
  Delete: "C",
};

const TECLAS_VALIDAS = new Set(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "+", "−", "×", "÷", ".", "(", ")", "=", "C", "⌫"]);

function piscarBotao(tecla) {
  const botao = botaoDaTecla.get(tecla);
  if (!botao) return;
  botao.classList.add("apertada");
  setTimeout(() => botao.classList.remove("apertada"), 110);
}

document.addEventListener("keydown", (e) => {
  if (modoAtual() !== "aberta" || ocupado()) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;   // deixa Ctrl+R, F5 etc. em paz

  const tecla = TRADUCAO[e.key] ?? e.key;
  if (!TECLAS_VALIDAS.has(tecla)) return;

  e.preventDefault();   // evita, por exemplo, o Enter "clicar" num botão que ficou com foco
  if (e.repeat && tecla !== "⌫") return;   // segurar uma tecla não repete dígitos
  piscarBotao(tecla);
  apertar(tecla);
});

desenhar();
