// ui.js — liga os botões e o teclado físico à lógica de calculo.js e desenha o LCD.
//
// Fluxo: tecla -> aplicarTecla(estado, tecla) -> novo estado -> desenhar(estado).
// Esta é a única parte que mexe no LCD da calculadora.

import {
  aplicarTecla, avaliar, estadoInicial, formatarExpressao, formatarTrecho, limitesDeCasas, MARCAS, mudarCasas,
  SINAL_IGUAL, TECLA_FRACAO, textoDoResultado as textoDoEstado,
} from "./calculo.js";
import { aoMudar, config, definir } from "./config.js";
import { modoAtual, ocupado } from "./estado.js";
import * as historico from "./historico.js";

const lcd = document.querySelector(".corpo .lcd-calc");
const campoExpressao = lcd.querySelector(".lcd-expressao");
const campoResultado = lcd.querySelector(".lcd-resultado");
const botaoExibicao = lcd.querySelector(".botao-exibicao");
const indicadorSci = [...lcd.querySelectorAll(".lcd-status .ind")].find((el) => el.textContent.trim() === "SCI");
const botaoMenosCasas = lcd.querySelector(".botao-casas[data-delta='-1']");
const botaoMaisCasas = lcd.querySelector(".botao-casas[data-delta='1']");
const teclas = [...document.querySelectorAll(".teclado .tecla")];

const MAX_EXPRESSAO = 20;   // caracteres que cabem no LCD; o começo da conta "rola" para fora

/**
 * A última conta salva só vale se tiver o formato esperado (dado corrompido é ignorado).
 * Conta salva pela v1 (fracao era true/false e o resultado já vinha formatado, ex. "½"):
 * refaz o resultado a partir de `continuar`, que guarda a forma exata.
 */
function estadoSalvo() {
  const salvo = historico.lerConta();
  const campos = ["expressao", "resultado", "continuar"];
  const ok = salvo && campos.every((c) => typeof salvo[c] === "string") && !salvo.erro;
  if (!ok) return estadoInicial();

  const estado = { ...estadoInicial(), ...salvo };
  // casas só vale se for um inteiro de 0 a 15 (dado ausente ou estranho volta ao automático)
  if (!Number.isInteger(estado.casas) || estado.casas < 0 || estado.casas > 15) estado.casas = null;
  // O cursor só vale dentro da conta (contas salvas antes das frações não têm `recuo`: cursor no fim)
  if (!Number.isInteger(estado.recuo) || estado.recuo < 0 || estado.recuo > estado.expressao.length) estado.recuo = 0;
  // Equação salva só vale com as raízes no formato certo; senão vira um resultado comum
  const raizesBoas = Array.isArray(estado.raizes) && estado.raizes.length >= 1 && estado.raizes.length <= 2
    && estado.raizes.every((r) => r && typeof r.decimal === "string" && typeof r.continuar === "string");
  if (!estado.equacao || !raizesBoas) Object.assign(estado, { equacao: false, raizes: null });
  if (typeof salvo.fracao === "string" || salvo.fracao === null) return estado;

  // formato antigo
  const r = salvo.concluido && salvo.continuar ? avaliar(salvo.continuar) : null;
  if (r && !r.erro) return { ...estado, resultado: r.decimal, fracao: r.fracao };
  return { ...estado, fracao: null, resultado: /^-?[\d.]+$/.test(salvo.resultado) ? salvo.resultado : "0" };
}

let estado = estadoSalvo();

/** Texto do resultado como o usuário escolheu ver (decimal ou fração; "x=…" se veio de uma equação). */
const textoDoResultado = () => textoDoEstado(estado, config().exibicao);

/** Expressão do LCD: números com vírgula e, se não couber, o começo "rola" para fora. */
function expressaoNoLcd(expressao) {
  const bonita = formatarExpressao(expressao);
  return bonita.length > MAX_EXPRESSAO ? "…" + bonita.slice(-(MAX_EXPRESSAO - 1)) : bonita;
}

/** Cria um elemento com classe e texto (textContent: nunca interpreta HTML). */
function criar(tag, classe, texto = "") {
  const e = document.createElement(tag);
  e.className = classe;
  e.textContent = texto;
  return e;
}

/**
 * Desenha a conta com as frações empilhadas (numerador sobre denominador) e o cursor.
 * A conta é um texto com marcadores ⟦cima⁄baixo⟧: aqui eles viram <span class="frac"> com duas
 * partes, e o CSS (telas.css) empilha as partes e traça a barra. `cursor` é a posição do cursor
 * no texto (ou -1 para não mostrar).
 */
function montarExpressao(expressao, cursor) {
  const { ABRE, DIV, FECHA } = MARCAS;
  const raiz = document.createDocumentFragment();
  let destino = raiz;   // onde o próximo texto entra: a raiz, o numerador ou o denominador
  let fracao = null;
  let trecho = "";
  const soltar = () => {
    if (trecho) destino.append(formatarTrecho(trecho));
    trecho = "";
  };

  for (let i = 0; i <= expressao.length; i++) {
    if (i === cursor) {
      soltar();
      destino.append(criar("i", "cursor"));
    }
    if (i === expressao.length) break;
    const c = expressao[i];
    if (c === ABRE) {
      soltar();
      fracao = criar("span", "frac");
      fracao.append(criar("span", "num"), criar("span", "den"));
      raiz.append(fracao);
      destino = fracao.firstChild;
    } else if (c === DIV && fracao) {
      soltar();
      destino = fracao.lastChild;
    } else if (c === FECHA && fracao) {
      soltar();
      destino = raiz;
      fracao = null;
    } else {
      trecho += c;
    }
  }
  soltar();

  // Parte vazia (só o cursor ou nada): ganha uma caixinha tracejada para dar para ver onde digitar.
  for (const parte of raiz.querySelectorAll(".num, .den")) {
    if (!parte.textContent) parte.classList.add("vazio");
  }
  return raiz;
}

/** Sem fração nem cursor fora do fim, o texto simples (com "…" se não couber) basta, como sempre foi. */
function desenharExpressao() {
  const { expressao, recuo, concluido } = estado;
  const temFracao = expressao.includes(MARCAS.ABRE);
  const mostrarCursor = !concluido && (temFracao || recuo > 0);
  if (!temFracao && !mostrarCursor) {
    campoExpressao.textContent = expressaoNoLcd(expressao);
    return;
  }
  campoExpressao.replaceChildren(montarExpressao(expressao, mostrarCursor ? expressao.length - recuo : -1));
}

/** Quanto mais longo o resultado, menor a fonte (CSS lê data-tam em telas.css). */
function tamanhoDoResultado(texto) {
  if (texto.includes("\n")) return "duas";   // duas raízes: uma linha para cada
  if (texto.length <= 7) return "normal";
  if (texto.length <= 10) return "medio";
  if (texto.length <= 15) return "pequeno";
  return "minimo";
}

function desenhar() {
  const texto = textoDoResultado();
  desenharExpressao();
  campoResultado.textContent = texto;
  campoResultado.dataset.tam = tamanhoDoResultado(texto);

  // Botão DEC/FRAC: o rótulo diz o modo escolhido. Ele fica "apagado" quando o resultado
  // atual não tem fração (inteiro ou número sendo digitado), porque aí trocar não muda nada.
  const fracao = config().exibicao === "fracao";
  botaoExibicao.textContent = fracao ? "FRAC" : "DEC";
  botaoExibicao.classList.toggle("ind-fraco", !estado.fracao);
  botaoExibicao.setAttribute("aria-label", fracao ? "Mostrando fração; mudar para decimal" : "Mostrando decimal; mudar para fração");

  // Botões de casas decimais: só acendem num resultado decimal que tenha o que arredondar.
  // Em FRAC (mostrando 1/3) ficam apagados: arredondar só faz sentido no decimal.
  // Indicador SCI: aceso com o painel da esquerda no modo científico.
  indicadorSci.classList.toggle("ind-fraco", config().modoPainel !== "SCI");

  const limites = limitesDeCasas(estado);
  const usaveis = !(fracao && estado.fracao);
  botaoMenosCasas.disabled = !(limites.podeMenos && usaveis);
  botaoMaisCasas.disabled = !(limites.podeMais && usaveis);
  botaoMenosCasas.classList.toggle("ind-fraco", botaoMenosCasas.disabled);
  botaoMaisCasas.classList.toggle("ind-fraco", botaoMaisCasas.disabled);
}

function apertar(tecla) {
  const antes = estado;
  // O ângulo (graus/radianos) é escolhido no painel SCI e fica salvo em config.
  estado = aplicarTecla({ ...estado, angulo: config().angulo }, tecla);
  // Um "=" que deu certo entra no histórico.
  if (estado.concluido && !estado.erro && !antes.concluido) {
    historico.adicionar({
      expressao: estado.expressao, valor: estado.resultado, fracao: estado.fracao, continuar: estado.continuar,
      equacao: estado.equacao, raizes: estado.raizes,
    });
  }
  historico.salvarConta(estado);
  desenhar();
}

/** Alterna entre decimal e fração (botão do LCD ou tecla F). A escolha fica salva. */
function alternarExibicao() {
  definir("exibicao", config().exibicao === "fracao" ? "decimal" : "fracao");
}

// Quem muda a exibição (aqui ou em outro lugar) dispara o redesenho; o indicador SCI segue o painel.
aoMudar((chave) => {
  if (chave === "exibicao" || chave === "modoPainel") desenhar();
});

botaoExibicao.addEventListener("click", () => {
  if (modoAtual() !== "aberta" || ocupado()) return;
  alternarExibicao();
  botaoExibicao.blur();   // senão Enter/Espaço "clicariam" no botão de novo
});

// Botões −,0 e +,0: uma casa decimal a menos ou a mais (só no que aparece; a conta segue exata).
for (const botao of [botaoMenosCasas, botaoMaisCasas]) {
  botao.addEventListener("click", () => {
    if (modoAtual() !== "aberta" || ocupado()) return;
    estado = mudarCasas(estado, Number(botao.dataset.delta));
    historico.salvarConta(estado);
    desenhar();
    botao.blur();
  });
}

/**
 * Uma tecla do painel SCI ("sin(", "π", "²"...) entra na conta da direita como se fosse
 * uma tecla do teclado. Mesmas travas dos botões (só com a concha aberta e parada).
 */
export function apertarTecla(tecla) {
  if (modoAtual() !== "aberta" || ocupado()) return;
  apertar(tecla);
}

/** Clicar numa conta do histórico manda o resultado dela para a calculadora. */
export function usarDoHistorico(item) {
  estado = {
    ...estadoInicial(),
    expressao: item.expressao,
    resultado: item.valor,
    fracao: item.fracao,
    concluido: true,          // o próximo operador continua a partir deste resultado
    continuar: item.continuar,
    equacao: Boolean(item.equacao),
    raizes: item.raizes ?? null,
  };
  historico.salvarConta(estado);
  desenhar();
}

/** Texto do último resultado (para a aba minimizada), como o usuário escolheu ver. */
export const ultimoResultado = () => (estado.erro ? "" : textoDoResultado());

// A tecla do botão é o próprio texto dele ("7", "÷", "⌫", "=" ...), ou o data-tecla quando o
// rótulo é diferente do que a lógica espera (a tecla "," manda "." para calculo.js).
const teclaDoBotao = (b) => b.dataset.tecla ?? b.textContent.trim();
const botaoDaTecla = new Map(teclas.map((b) => [teclaDoBotao(b), b]));

for (const botao of teclas) {
  botao.addEventListener("click", () => {
    if (modoAtual() !== "aberta") return;
    apertar(teclaDoBotao(botao));
    botao.blur();   // senão Enter/Espaço "clicariam" no botão de novo
  });
}

// ---- Teclado físico: traduz a tecla do computador para a tecla do botão ----

// O "x" do teclado é a VARIÁVEL das equações (a multiplicação é o "*"). "a" abre a fração a/b.
const TRADUCAO = {
  "*": "×", X: "x",
  "/": "÷",
  a: TECLA_FRACAO, A: TECLA_FRACAO,
  ArrowLeft: "←", ArrowRight: "→",
  p: "π", P: "π",
  "-": "−",
  ",": ".",
  Enter: "=",
  Backspace: "⌫",
  Escape: "C",
  Delete: "C",
};

const TECLAS_VALIDAS = new Set(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "+", "−", "×", "÷", ".", "(", ")", "=", "C", "⌫", "^", "!", "π", "x", TECLA_FRACAO, "←", "→"]);
const SE_REPETE = new Set(["⌫", "←", "→"]);   // segurar essas teclas repete (os dígitos não)

function piscar(botao) {
  if (!botao) return;
  botao.classList.add("apertada");
  setTimeout(() => botao.classList.remove("apertada"), 110);
}

document.addEventListener("keydown", (e) => {
  if (modoAtual() !== "aberta" || ocupado()) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;   // deixa Ctrl+R, F5 etc. em paz

  if (e.key === "f" || e.key === "F") {
    e.preventDefault();
    if (!e.repeat) alternarExibicao();
    return;
  }

  let tecla = TRADUCAO[e.key] ?? e.key;
  // A tecla "=" do teclado: com um x na conta e sem sinal ainda, ela escreve o = da equação
  // (o Enter é quem calcula). Fora disso, "=" calcula, como sempre.
  if (e.key === "=" && estado.expressao.includes("x") && !estado.expressao.includes("=") && !estado.concluido) tecla = SINAL_IGUAL;
  if (tecla !== SINAL_IGUAL && !TECLAS_VALIDAS.has(tecla)) return;

  e.preventDefault();   // evita, por exemplo, o Enter "clicar" num botão que ficou com foco
  if (e.repeat && !SE_REPETE.has(tecla)) return;   // segurar uma tecla não repete dígitos
  piscar(botaoDaTecla.get(tecla));
  apertar(tecla);
});

desenhar();
