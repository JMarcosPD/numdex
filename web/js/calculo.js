// calculo.js — matemática e lógica das teclas. NÃO mexe no DOM (por isso dá para
// testar em testes.html e no Node).
//
// Duas partes:
//   1. avaliar(expressao, angulo)  -> calcula com math.js (frações exatas ou científica, sem eval)
//   2. aplicarTecla(estado, tecla) -> "o que acontece quando aperto esta tecla?"
//      Recebe o estado atual da calculadora e DEVOLVE um estado novo (sem alterar o antigo).
//      Assim a tela só precisa desenhar o estado que recebe (ver ui.js).

import { resolver } from "./equacao.js";

// math.js vem de <script src="vendor/math.min.js"> e fica em globalThis.math.
//
// DUAS calculadoras (instâncias do math.js), porque nenhuma sozinha serve para tudo:
//   - FRAÇÃO: todo número digitado vira fração exata. Assim 1/3 + 1/6 = 1/2 (com números
//     comuns do JS daria 0.5000000000000001) e 0.1 + 0.2 = 3/10. Mas sqrt, sin, log e !
//     não aceitam Fraction (dão erro "Cannot implicitly convert").
//   - NÚMERO: números comuns do JS, para as contas científicas (√, sin, log, π, e, !, xʸ).
//     O resultado é aproximado (√2 não tem fração mesmo), então só existe em decimal.
// Por que xʸ vai para a de NÚMERO? Na de fração, 9^9^9 tentaria montar um número com
// centenas de milhões de dígitos e travaria o app; na de número dá Infinity na hora (= ERRO).
// Só x² e 1/x (expoentes fixos 2 e −1) ficam na de fração: (1/3)² = 1/9 exato.

const bloqueada = () => {
  throw new Error("função desativada");
};

/**
 * Cria uma instância já "travada". Segurança: o math.js tem funções que mexem no próprio
 * interpretador; nossa entrada só vem das teclas, mas travamos mesmo assim (recomendação
 * oficial da biblioteca). Guardamos o evaluate ANTES de bloqueá-lo: a versão exposta passa
 * a lançar erro, mas esta referência continua funcionando. `nossas` = funções que
 * substituem as do math.js (o seno em graus, por exemplo); precisam entrar antes do bloqueio.
 */
function criarCalculadora(tipoDeNumero, nossas = {}) {
  const instancia = globalThis.math.create();
  instancia.config({ number: tipoDeNumero });
  const calcular = instancia.evaluate;
  if (Object.keys(nossas).length) instancia.import(nossas, { override: true });
  instancia.import(
    { import: bloqueada, createUnit: bloqueada, evaluate: bloqueada, parse: bloqueada, simplify: bloqueada, derivative: bloqueada },
    { override: true },
  );
  return calcular;
}

// ---- trigonometria em graus ou radianos
// `anguloAtual` só muda dentro de avaliar(), logo antes de calcular (o cálculo é síncrono).
let anguloAtual = "DEG";
const paraRadianos = (x) => (anguloAtual === "DEG" ? (x * Math.PI) / 180 : x);
const deRadianos = (x) => (anguloAtual === "DEG" ? (x * 180) / Math.PI : x);
/**
 * O computador erra na 16ª casa: sin(30°) dá 0,49999999999999994 e cos(90°) dá 6e-17.
 * Arredondar em 12 casas devolve 0,5 e 0 (e não muda nenhum resultado "de verdade").
 * Só para |v| < 1000: acima disso, multiplicar por 10^12 passaria do limite de precisão do JS.
 */
const limpar = (v) => (Math.abs(v) < 1000 ? Math.round(v * 1e12) / 1e12 : v);

const trigonometria = {
  sin: (x) => limpar(Math.sin(paraRadianos(x))),
  cos: (x) => limpar(Math.cos(paraRadianos(x))),
  tan: (x) => {
    const r = paraRadianos(x);
    if (Math.abs(Math.cos(r)) < 1e-12) throw new Error("tan(90°) não existe");
    return limpar(Math.tan(r));
  },
  // Fora de [-1, 1] o arco-seno não existe nos reais: NaN vira ERRO em avaliar().
  asin: (x) => limpar(deRadianos(Math.asin(x))),
  acos: (x) => limpar(deRadianos(Math.acos(x))),
  atan: (x) => limpar(deRadianos(Math.atan(x))),
};

const calcularFracao = criarCalculadora("Fraction");
const calcularNumero = criarCalculadora("number", trigonometria);

const OPERADORES = ["+", "−", "×", "÷"];
const ehOperador = (c) => OPERADORES.includes(c);
const ehDigito = (c) => c !== undefined && c >= "0" && c <= "9";
const LIMITE_EXPRESSAO = 60;

// ---- teclas do modo SCI (painel esquerdo). Cada uma entra na expressão como um "pedaço":
export const FUNCOES = ["sin(", "cos(", "tan(", "sin⁻¹(", "cos⁻¹(", "tan⁻¹(", "log(", "ln(", "√(", "10^(", "e^("];
export const CONSTANTES = ["π", "e"];
export const POSFIXOS = ["²", "⁻¹", "!"];   // vêm DEPOIS de um valor: 5², 4⁻¹, 5!
// Pedaços de vários caracteres: o ⌫ apaga o pedaço inteiro (apagar só o "(" de "sin(" deixaria "sin" solto).
const PEDACOS = [...FUNCOES, "⁻¹"].sort((a, b) => b.length - a.length);

// ---- fração empilhada (tecla a/b) e equações (teclas x e =).
// A conta continua sendo UM texto, e a fração é só um texto com marcadores: ⟦cima⁄baixo⟧.
// Quem desenha (ui.js) transforma os marcadores em "cima sobre baixo". Os marcadores sempre
// vêm completos (⟦ ⁄ ⟧), então nunca existe fração aberta.
export const MARCAS = { ABRE: "⟦", DIV: "⁄", FECHA: "⟧" };
const { ABRE, DIV, FECHA } = MARCAS;
export const TECLA_FRACAO = "a/b";
export const TECLA_X = "x";
// O "=" DENTRO da equação (2x = 6). Tem outro nome porque a tecla "=" calcula; no texto da conta ele vira "=".
export const SINAL_IGUAL = "==";

/** A expressão termina num valor completo (número, ")", π, e, x, ², ⁻¹, !, fração fechada)? */
const fechaValor = (c) => c === ")" || c === "π" || c === "e" || c === "x" || c === "²" || c === "¹" || c === "!" || c === FECHA;
const terminaEmValor = (c) => ehDigito(c) || c === "." || fechaValor(c);

/** Depois destes (ou no começo) só o "−" pode entrar, para escrever um número negativo: (−2, 2^−1, x=−3. */
const abreTermo = (c) => "(^=⟦⁄".includes(c);   // "" (começo da conta) também conta: "abc".includes("") é true

/** Há x ou o sinal de igual na conta? Então o "=" resolve uma equação em vez de calcular. */
export const ehEquacao = (expressao) => /[x=]/.test(expressao);

// ½ ¼ ¾ existem como caracteres; as outras frações aparecem como n/d.
const FRACOES_SIMPLES = { "1/2": "½", "1/4": "¼", "3/4": "¾" };

// Decimal: até 10 algarismos significativos (o LCD não comporta muito mais) e no máximo
// 15 casas depois da vírgula (para 1/1024 = 0,0009765625 ainda sair exato).
const ALGARISMOS = 10;
const MAX_CASAS = 15;

// ---------------------------------------------------------------- formatos
//
// Dentro do programa os números ficam SEMPRE no formato "de máquina": ponto decimal e sem
// separador de milhar ("1234.5", "1/3"). Só na hora de mostrar eles viram "1.234,5".
// Assim as contas nunca confundem o ponto do milhar com o ponto decimal.

/**
 * O coração do arredondamento: n/d (positivos, BigInt) -> texto decimal com `casas` casas.
 * Usa BigInt (inteiros sem limite de tamanho): com números comuns, 1/3 de um número enorme
 * perderia dígitos. A conta é uma "divisão longa": multiplica por 10^casas e divide.
 *   aparar = true  -> tira os zeros do fim ("0.50" vira "0.5"): é o modo automático
 *   aparar = false -> mantém as casas pedidas ("1.00"), como o Excel: botões − e + do LCD
 */
function arredondarParaTexto(negativo, n, d, casas, aparar) {
  // Arredonda "meio para cima": (2·n·10^casas + d) ÷ (2·d) é o mesmo que somar 0,5 e truncar.
  const escala = 10n ** BigInt(casas);
  const digitos = ((2n * n * escala + d) / (2n * d)).toString().padStart(casas + 1, "0");
  const parteInteira = casas ? digitos.slice(0, -casas) : digitos;
  let parteDecimal = casas ? digitos.slice(-casas) : "";
  if (aparar) parteDecimal = parteDecimal.replace(/0+$/, "");
  const texto = parteDecimal ? `${parteInteira}.${parteDecimal}` : parteInteira;
  // Sem "-0": -0,001 com 2 casas é 0,00 (o sinal só fica se sobrou algum algarismo diferente de zero).
  return negativo && /[1-9]/.test(texto) ? "-" + texto : texto;
}

/** Fração exata (do math.js) -> decimal automático, no formato de máquina ("0.3333333333"). */
function fracaoParaDecimal(valor) {
  const negativo = Number(valor.s) < 0;
  const n = BigInt(valor.n);   // math.js 14 já usa BigInt aqui; BigInt() garante nas versões antigas
  const d = BigInt(valor.d);

  // Quantas casas decimais: os algarismos da parte inteira "gastam" os 10 significativos.
  // Se a parte inteira é 0, os zeros logo depois da vírgula não contam (0,000123...).
  const inteira = n / d;
  let casas;
  if (inteira > 0n) {
    casas = Math.max(0, ALGARISMOS - inteira.toString().length);
  } else {
    let zeros = 0;
    for (let resto = n * 10n; resto < d && zeros < MAX_CASAS; resto *= 10n) zeros++;
    casas = Math.min(MAX_CASAS, zeros + ALGARISMOS);
  }
  return arredondarParaTexto(negativo, n, d, casas, true);
}

// ---------------------------------------------------------------- casas decimais (botões −,0 e +,0)
//
// O usuário pode pedir menos ou mais casas depois da vírgula (0,3333333333 -> 0,33), como no
// Excel. É SÓ um jeito de mostrar: `estado.continuar` (o valor exato) nunca muda, então
// continuar a conta (× 3) segue exata. `estado.casas` é null no automático, ou o nº escolhido.

/** "-1/3", "5" ou "1.414213562" -> { negativo, n, d } em BigInt; null se o formato não é esse (ex.: "1e-7"). */
function lerExato(texto) {
  if (!/^-?\d+(\.\d+)?(\/\d+)?$/.test(texto)) return null;
  const negativo = texto.startsWith("-");
  const [a, b] = (negativo ? texto.slice(1) : texto).split("/");
  if (b !== undefined) return { negativo, n: BigInt(a), d: BigInt(b) };
  const [inteira, decimal = ""] = a.split(".");
  return { negativo, n: BigInt(inteira + decimal), d: 10n ** BigInt(decimal.length) };
}

const mdc = (a, b) => (b === 0n ? a : mdc(b, a % b));

/**
 * Quantas casas o decimal exato precisa, ou null se é uma dízima (1/3 nunca termina).
 * Só termina se, depois de simplificar, o denominador tem apenas fatores 2 e 5 (1/8 = 0,125).
 * Precisa de max(vezes que cabe o 2, vezes que cabe o 5) casas.
 */
function casasExatas({ n, d }) {
  d /= mdc(n, d) || 1n;
  let dois = 0, cinco = 0;
  while (d % 2n === 0n) { d /= 2n; dois++; }
  while (d % 5n === 0n) { d /= 5n; cinco++; }
  return d === 1n ? Math.max(dois, cinco) : null;
}

/** Valor exato ("1/3") com exatamente `casas` casas, formato de máquina ("0.33"); null se não der para ler. */
export function arredondar(continuar, casas) {
  const exato = lerExato(continuar);
  return exato ? arredondarParaTexto(exato.negativo, exato.n, exato.d, casas, false) : null;
}

/**
 * O que os botões podem fazer agora. Só há o que arredondar depois de um "=" bem-sucedido:
 *   atuais  -> casas que aparecem agora
 *   maximo  -> até quantas dá para mostrar (decimal exato: as suas casas; dízima: 15)
 *   podeMenos / podeMais -> acendem ou apagam o botão
 */
export function limitesDeCasas(estado) {
  const nenhum = { atuais: 0, maximo: 0, podeMenos: false, podeMais: false };
  if (!estado.concluido || estado.erro) return nenhum;
  if (estado.raizes?.length > 1) return nenhum;   // duas raízes: não há "o" resultado para arredondar
  const exato = lerExato(estado.continuar);
  if (!exato) return nenhum;
  const automaticas = (estado.resultado.split(".")[1] ?? "").length;
  const atuais = estado.casas ?? automaticas;
  const maximo = Math.min(MAX_CASAS, casasExatas(exato) ?? MAX_CASAS);
  return { atuais, maximo, podeMenos: atuais > 0, podeMais: atuais < maximo };
}

/** Uma casa a menos (delta -1) ou a mais (+1). Se o botão está apagado, não muda nada. */
export function mudarCasas(estado, delta) {
  const { atuais, podeMenos, podeMais } = limitesDeCasas(estado);
  if (delta < 0 ? !podeMenos : !podeMais) return estado;
  return { ...estado, casas: atuais + delta };
}

/** O decimal que o LCD mostra (formato de máquina): o automático ou o arredondado pelo usuário. */
export function resultadoNaTela(estado) {
  if (estado.casas == null || !estado.concluido || estado.erro) return estado.resultado;
  return arredondar(estado.continuar, estado.casas) ?? estado.resultado;
}

/** Número comum do JS (resultado de √, sin...) -> formato de máquina com 10 significativos. */
function numeroParaDecimal(valor) {
  return String(Number(valor.toPrecision(ALGARISMOS)));   // 1.4142135623730951 -> "1.414213562"
}

/**
 * Formato de máquina -> formato brasileiro: "-1234567.5" -> "-1.234.567,5".
 * Também serve para o número que está sendo digitado ("12." -> "12,").
 * Qualquer outra coisa ("ERRO") volta igual.
 */
export function formatarNumero(texto) {
  const partes = /^(-?)(\d*)(\.?)(\d*)(e[+-]?\d+)?$/.exec(texto);
  if (!partes) return texto;
  const [, sinal, inteira, ponto, decimal, expoente = ""] = partes;
  // A expressão regular acha cada posição seguida de grupos de 3 algarismos até o fim
  // ("(?=(\d{3})+$)") que não seja o começo ("\B"), e põe um ponto ali.
  const comMilhar = inteira.replace(/\B(?=(\d{3})+$)/g, ".");
  return sinal + comMilhar + (ponto ? "," : "") + decimal + expoente;
}

/** "1/2" -> "½", "-3/4" -> "-¾", "5/6" -> "5/6". */
export function formatarFracao(fracao) {
  const negativo = fracao.startsWith("-");
  const simples = FRACOES_SIMPLES[negativo ? fracao.slice(1) : fracao];
  return simples ? (negativo ? "-" : "") + simples : fracao;
}

/**
 * O texto que vai para o LCD, conforme a escolha do botão FRAC/DEC.
 * Se não há fração (resultado inteiro, irracional, número sendo digitado), mostra o decimal.
 */
export function exibir(decimal, fracao, exibicao) {
  return exibicao === "fracao" && fracao ? formatarFracao(fracao) : formatarNumero(decimal);
}

/** Um pedaço de conta (sem marcadores de fração): números no formato brasileiro e espaços em volta dos operadores. */
export function formatarTrecho(trecho) {
  return trecho
    .replace(/\d+\.?\d*/g, formatarNumero)
    .replace(/([+−×÷=])/g, " $1 ");
}

/** Fração empilhada em texto de uma linha (para o histórico): "⟦1⁄2×x⟧" -> "1/(2×x)". */
function emUmaLinha(expressao) {
  const agrupar = (parte) => (/^[\dx.]*$/.test(parte) ? parte : `(${parte})`);
  return expressao.replace(/⟦([^⟦⟧⁄]*)⁄([^⟦⟧⁄]*)⟧/g, (_, cima, baixo) => `${agrupar(cima)}/${agrupar(baixo)}`);
}

/** "1234.5÷3" -> "1.234,5 ÷ 3" (espaços em volta dos operadores e números no formato brasileiro). */
export function formatarExpressao(expressao) {
  return formatarTrecho(emUmaLinha(expressao)).trim();
}

// ---------------------------------------------------------------- equações (x)

/** Raiz do resolvedor ({ exata: {n, d} } ou { aprox }) -> { decimal, fracao, continuar } como o resto do app. */
function formatarRaiz(raiz) {
  if (raiz.aprox !== undefined) {
    const decimal = numeroParaDecimal(raiz.aprox);
    return { decimal, fracao: null, continuar: decimal };
  }
  const { n, d } = raiz.exata;
  const negativo = n < 0n;
  const modulo = negativo ? -n : n;
  const forma = `${negativo ? "-" : ""}${modulo}${d === 1n ? "" : "/" + d}`;
  return { decimal: fracaoParaDecimal({ s: negativo ? -1 : 1, n: modulo, d }), fracao: d === 1n ? null : forma, continuar: forma };
}

/**
 * Resolve a equação ("⟦1⁄2×x⟧=50", "x²−5×x+6=0"). Devolve { raizes: [{decimal, fracao, continuar}, ...] }
 * com 1 ou 2 raízes em ordem crescente, ou { erro: true, motivo: "SEM SOLUÇÃO" } (texto curto para o LCD).
 */
export function resolverEquacao(expressao) {
  const r = resolver(expressao);
  if (r.erro) return { erro: true, motivo: r.erro };
  return { raizes: r.raizes.map(formatarRaiz) };
}

/**
 * Texto das raízes no LCD, conforme o botão DEC/FRAC. Uma raiz: "x=½". Duas opostas: "x=±2".
 * Duas quaisquer: duas linhas "x1=…" e "x2=…" (ou "x=A ou B" numa linha, `emLinha`, para o histórico).
 */
export function exibirEquacao(raizes, exibicao, emLinha = false) {
  const texto = (r) => exibir(r.decimal, r.fracao, exibicao);
  if (raizes.length === 1) return "x=" + texto(raizes[0]);
  const [a, b] = raizes;
  if (a.decimal === "-" + b.decimal) return "x=±" + texto(b);
  return emLinha ? `x=${texto(a)} ou ${texto(b)}` : `x1=${texto(a)}\nx2=${texto(b)}`;
}

/** O texto grande do LCD para o estado atual (conta comum ou equação), como o usuário escolheu ver. */
export function textoDoResultado(estado, exibicao) {
  const unico = exibir(resultadoNaTela(estado), estado.fracao, exibicao);
  if (!estado.equacao || estado.erro) return unico;
  return estado.raizes?.length === 2 ? exibirEquacao(estado.raizes, exibicao) : "x=" + unico;
}

/** Valor de um item do histórico, como o usuário escolheu ver (equação ou conta comum). */
export function textoDoItem(item, exibicao) {
  return item.equacao && item.raizes ? exibirEquacao(item.raizes, exibicao, true) : exibir(item.valor, item.fracao, exibicao);
}

// ---------------------------------------------------------------- avaliar

/** "(1+2" -> "(1+2)": cada parte de uma fração fecha os próprios parênteses esquecidos. */
function fecharParenteses(texto) {
  const abertos = (texto.match(/\(/g) || []).length - (texto.match(/\)/g) || []).length;
  return texto + ")".repeat(Math.max(0, abertos));
}

/** ⟦cima⁄baixo⟧ -> ((cima)÷(baixo)): a fração empilhada vira uma divisão com parênteses. */
function expandirFracoes(expressao) {
  return expressao.replace(/⟦([^⟦⟧⁄]*)⁄([^⟦⟧⁄]*)⟧/g, (_, cima, baixo) => `((${fecharParenteses(cima)})÷(${fecharParenteses(baixo)}))`);
}

/**
 * Expressão das teclas -> texto que o math.js entende. A ordem importa: os símbolos de
 * vários caracteres (sin⁻¹, ⁻¹) são trocados antes dos menores que fazem parte deles.
 */
function paraMathjs(expressao) {
  return expandirFracoes(expressao)
    .replace(/sin⁻¹\(/g, "asin(")
    .replace(/cos⁻¹\(/g, "acos(")
    .replace(/tan⁻¹\(/g, "atan(")
    .replace(/⁻¹/g, "^(-1)")
    .replace(/²/g, "^2")
    .replace(/log\(/g, "log10(")      // log  = base 10 (antes do ln, que vira "log")
    .replace(/ln\(/g, "log(")         // ln   = logaritmo natural
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
    .replace(/,/g, ".");
}

/** Usa a calculadora de NÚMERO? Sim se há função, constante, fatorial ou xʸ (letras, π, √, !, ^). */
const ehCientifica = (expressao) => /[a-zπ√!^]/i.test(expressao);

/**
 * Calcula uma expressão como "1/3 + 1/6" (aceita × ÷ − vírgula decimal e as teclas do modo SCI).
 * `angulo`: "DEG" (graus) ou "RAD" (radianos), para sin/cos/tan e as inversas.
 * Devolve { decimal, fracao, continuar } ou { erro: true }, tudo no formato de máquina:
 *   decimal   -> "0.3333333333" (arredondado para caber no LCD)
 *   fracao    -> "1/3", ou null se o resultado não é uma fração (inteiro ou irracional)
 *   continuar -> forma EXATA para reaproveitar o resultado numa nova conta ("1/3")
 */
export function avaliar(expressao, angulo = "DEG") {
  let texto = paraMathjs(expressao);

  // Fecha parênteses esquecidos: "(1+2" vira "(1+2)"
  const abertos = (texto.match(/\(/g) || []).length - (texto.match(/\)/g) || []).length;
  texto += ")".repeat(Math.max(0, abertos));

  let valor;
  try {
    anguloAtual = angulo === "RAD" ? "RAD" : "DEG";
    valor = ehCientifica(expressao) ? calcularNumero(texto) : calcularFracao(texto);
  } catch {
    return { erro: true };   // divisão por zero, sintaxe inválida, tan(90°), etc.
  }

  // Complex (√−1, ln(−1)), Infinity (171!) e NaN (sin⁻¹(2)) caem no { erro: true } do fim.
  const tipo = globalThis.math.typeOf(valor);

  if (tipo === "Fraction") {
    const forma = valor.toFraction();            // "1/2", "-3/2" ou "5"
    return {
      decimal: fracaoParaDecimal(valor),
      fracao: forma.includes("/") ? forma : null,
      continuar: forma,
    };
  }

  if (tipo === "number" && Number.isFinite(valor)) {
    const decimal = numeroParaDecimal(valor);
    return { decimal, fracao: null, continuar: decimal };
  }

  return { erro: true };
}

// ---------------------------------------------------------------- teclas

export function estadoInicial() {
  return {
    expressao: "",     // o que foi digitado, com os símbolos das teclas ("1÷3+1÷6", ponto decimal)
    recuo: 0,          // quantos caracteres há DEPOIS do cursor (0 = cursor no fim, o normal)
    resultado: "0",    // número do LCD grande, em decimal no formato de máquina ("0.5")
    fracao: null,      // o mesmo resultado como fração ("1/2"), ou null se não há fração
    casas: null,       // casas decimais escolhidas nos botões −,0 / +,0 (null = automático)
    angulo: "DEG",     // sin/cos/tan em graus ("DEG") ou radianos ("RAD"); ui.js copia do ⚙
    concluido: false,  // true logo depois de "=" (a próxima tecla decide se recomeça)
    erro: false,
    continuar: "",     // resultado em forma reaproveitável numa nova conta ("" com duas raízes)
    equacao: false,    // o resultado veio de uma equação: o LCD mostra "x=…"
    raizes: null,      // equação: lista de raízes { decimal, fracao, continuar } (1 ou 2)
  };
}

/** Último número digitado em "3+12.5" -> "12.5" ("" se a expressão termina em operador). */
function ultimoNumero(expressao) {
  return expressao.match(/[0-9.]*$/)[0];
}

/** Resultado "ao vivo": mostra o número que está sendo digitado (o que fica ANTES do cursor). */
function comNumeroAoVivo(estado) {
  const antes = estado.expressao.slice(0, estado.expressao.length - estado.recuo);
  const numero = ultimoNumero(antes);
  return {
    ...estado,
    resultado: numero || (estado.expressao ? estado.resultado : "0"),
    fracao: null,
    casas: null,
    equacao: false,
    raizes: null,
  };
}

// ---------------------------------------------------------------- cursor e frações empilhadas
//
// A conta é um texto e o cursor fica entre `antes` e `depois` (os dois pedaços do texto).
// Quase sempre `depois` é vazio (cursor no fim); só as setas ← → e a fração a/b o deslocam.
// Todas as regras de digitação olham só para `antes` (o que está à esquerda do cursor).

/**
 * Onde o cursor está: dentro de uma fração (profundidade 1) ou fora (0), e quantos "(" ainda
 * estão abertos NA PARTE atual. Cada parte de uma fração fecha os seus parênteses sozinha, então
 * o "(" que ficou aberto no numerador não conta quando o cursor está no denominador.
 */
function contextoDe(antes) {
  let inicio = 0;
  let profundidade = 0;
  for (let i = 0; i < antes.length; i++) {
    if (antes[i] === ABRE) [profundidade, inicio] = [1, i + 1];
    else if (antes[i] === DIV) inicio = i + 1;
    else if (antes[i] === FECHA) profundidade = 0;
  }
  // Fora de fração, o texto da "parte" é a conta toda sem as frações já fechadas (que têm parênteses próprios).
  const parte = profundidade ? antes.slice(inicio) : antes.replace(/⟦[^⟦⟧]*⟧/g, "");
  const abertos = (parte.match(/\(/g) || []).length - (parte.match(/\)/g) || []).length;
  return { profundidade, abertos };
}

/** Quantos caracteres o cursor atravessa de uma vez: "sin(" e "⁻¹" são um bloco só. */
const tamanhoDoBloco = (pedacos, texto, noFim) => {
  const bloco = pedacos.find((p) => (noFim ? texto.endsWith(p) : texto.startsWith(p)));
  return bloco ? bloco.length : 1;
};

function moverEsquerda(antes, depois) {
  const n = Math.min(antes.length, tamanhoDoBloco(PEDACOS, antes, true));
  return [antes.slice(0, antes.length - n), antes.slice(antes.length - n) + depois];
}

function moverDireita(antes, depois) {
  const n = Math.min(depois.length, tamanhoDoBloco(PEDACOS, depois, false));
  return [antes + depois.slice(0, n), depois.slice(n)];
}

/**
 * ⌫ à esquerda do cursor. Nos marcadores da fração ele não apaga o "esqueleto" de repente:
 *   - início do denominador vazio: desfaz a fração e o numerador volta a ser um número comum
 *   - fração totalmente vazia: some
 *   - nos outros marcadores (⟦ ⁄ ⟧): só move o cursor (apagar o ⁄ juntaria numerador e denominador)
 */
function apagar(antes, depois) {
  if (antes.endsWith(DIV) && depois.startsWith(FECHA)) {
    const i = antes.lastIndexOf(ABRE);
    return [antes.slice(0, i) + antes.slice(i + 1, -1), depois.slice(1)];
  }
  if (antes.endsWith(ABRE) && depois.startsWith(DIV + FECHA)) return [antes.slice(0, -1), depois.slice(2)];
  if (antes.endsWith(ABRE) || antes.endsWith(DIV) || antes.endsWith(FECHA)) return moverEsquerda(antes, depois);
  const n = tamanhoDoBloco(PEDACOS, antes, true);
  return [antes.slice(0, antes.length - n), depois];
}

export function aplicarTecla(estadoAntigo, tecla) {
  if (tecla === "C") return estadoInicial();

  let estado = estadoAntigo;

  // Depois de um erro, qualquer tecla recomeça do zero.
  if (estado.erro) estado = estadoInicial();

  if (tecla === "=") {
    if (!estado.expressao || estado.concluido) return estado;
    const pronto = { ...estado, casas: null, concluido: true, recuo: 0, equacao: false, raizes: null };
    if (ehEquacao(estado.expressao)) {
      const r = resolverEquacao(estado.expressao);
      if (r.erro) return { ...pronto, resultado: r.motivo, fracao: null, erro: true };
      const [primeira, segunda] = r.raizes;
      // Com duas raízes não há "o resultado" para continuar a conta: continuar fica vazio.
      return { ...pronto, resultado: primeira.decimal, fracao: primeira.fracao, continuar: segunda ? "" : primeira.continuar, equacao: true, raizes: r.raizes };
    }
    const r = avaliar(estado.expressao, estado.angulo);
    if (r.erro) return { ...pronto, resultado: "ERRO", fracao: null, erro: true };
    return { ...pronto, resultado: r.decimal, fracao: r.fracao, continuar: r.continuar };
  }

  // O cursor divide a conta em dois pedaços. Aqui, `recuo` é "quantos caracteres sobram à direita".
  const tamanho = estado.expressao.length;
  const recuo = Math.min(Math.max(0, estado.recuo ?? 0), tamanho);
  let antes = estado.expressao.slice(0, tamanho - recuo);
  let depois = estado.expressao.slice(tamanho - recuo);

  // Depois de "=": operador continua a partir do resultado; qualquer outra coisa recomeça.
  if (estado.concluido) {
    if (tecla === "⌫" || tecla === "→") {
      // Volta a editar a mesma conta (sem apagar nada).
      return comNumeroAoVivo({ ...estado, concluido: false, recuo: 0 });
    }
    if (tecla === "←") {
      antes = estado.expressao;   // reabre a conta e o cursor dá o primeiro passo para trás
    } else {
      // Operador, ^ ou pós-fixo (², ⁻¹, !) continuam a partir do resultado: 5 = ² -> 5².
      // Para ^ e pós-fixos, uma fração ou negativo vai entre parênteses: (2/3)² e não 2/3²
      // (que seria 2/9, porque a potência vem antes da divisão). Equação com duas raízes: sem
      // resultado único (continuar vazio), então qualquer tecla recomeça.
      const continua = estado.continuar !== "" && (ehOperador(tecla) || tecla === "^" || POSFIXOS.includes(tecla));
      const anterior = estado.continuar.replace(/-/g, "−");
      const simples = /^[\d.]+$/.test(estado.continuar);
      antes = !continua ? "" : ehOperador(tecla) || simples ? anterior : `(${anterior})`;
    }
    depois = "";
  }

  const ultimo = antes.slice(-1);

  if (tecla === "⌫") {
    [antes, depois] = apagar(antes, depois);
  } else if (tecla === "←") {
    [antes, depois] = moverEsquerda(antes, depois);
  } else if (tecla === "→") {
    [antes, depois] = moverDireita(antes, depois);
  } else if (antes.length + depois.length >= LIMITE_EXPRESSAO) {
    return estado;   // conta longa demais: ignora
  } else if (tecla === TECLA_FRACAO) {
    // Cria ⟦ ⁄ ⟧. Se há um número logo antes (o "1" de 1 a/b), ele vira o numerador e o cursor
    // cai no denominador; senão a fração nasce vazia, com o cursor no numerador.
    if (contextoDe(antes).profundidade > 0) return estado;   // fração dentro de fração: não
    const numero = ultimoNumero(antes);
    antes = antes.slice(0, antes.length - numero.length);
    if (!numero && fechaValor(ultimo)) antes += "×";         // 2x a/b -> 2x×(a/b)
    antes += ABRE + numero.replace(/\.$/, "") + (numero ? DIV : "");
    depois = (numero ? "" : DIV) + FECHA + depois;
  } else if (tecla === TECLA_X) {
    if (terminaEmValor(ultimo)) antes += "×";                // 2x -> 2×x
    antes += "x";
  } else if (tecla === SINAL_IGUAL) {
    // O = da equação: uma vez só, fora de fração e de parênteses abertos, e depois de um valor.
    const { profundidade, abertos } = contextoDe(antes);
    if ((antes + depois).includes("=") || profundidade > 0 || abertos > 0 || !terminaEmValor(ultimo)) return estado;
    if (ultimo === ".") antes = antes.slice(0, -1);
    antes += "=";
  } else if (ehDigito(tecla)) {
    if (fechaValor(ultimo)) antes += "×";        // (2)3 -> (2)×3, π2 -> π×2, 5²3 -> 5²×3, x2 -> x×2
    antes += tecla;
  } else if (tecla === ".") {
    if (ultimoNumero(antes).includes(".")) return estado;   // 1.2.3 não existe
    if (!ultimoNumero(antes)) {
      if (fechaValor(ultimo)) antes += "×";
      antes += "0";                              // ".5" vira "0.5"
    }
    antes += ".";
  } else if (tecla === "(" || FUNCOES.includes(tecla) || CONSTANTES.includes(tecla)) {
    // Multiplicação implícita: 2( -> 2×(, 2sin( -> 2×sin(, 2π -> 2×π
    if (terminaEmValor(ultimo)) antes += "×";
    antes += tecla;
  } else if (tecla === "^" || POSFIXOS.includes(tecla)) {
    // Só depois de um valor: "^" e "²" soltos no começo, depois de um operador ou de "(" não existem.
    if (!terminaEmValor(ultimo)) return estado;
    if (ultimo === ".") antes = antes.slice(0, -1);       // "5." ² -> "5²"
    antes += tecla;
  } else if (tecla === ")") {
    if (contextoDe(antes).abertos <= 0 || ehOperador(ultimo) || abreTermo(ultimo)) return estado;
    antes += ")";
  } else if (ehOperador(tecla)) {
    if (ultimo === ".") antes = antes.slice(0, -1);       // "5." + -> "5+"
    const base = antes.slice(-1);
    if (abreTermo(base)) {
      if (tecla !== "−") return estado;              // só o menos pode abrir (número negativo): (−2, 2^−1
      antes += tecla;
    } else if (ehOperador(base)) {
      // Trocar de operador: "5+" e depois "×" -> "5×". Não deixa sobrar só um operador solto.
      if (abreTermo(antes.slice(-2, -1)) && tecla !== "−") return estado;
      antes = antes.slice(0, -1) + tecla;
    } else {
      antes += tecla;
    }
  } else {
    return estado;   // tecla desconhecida
  }

  return comNumeroAoVivo({ ...estado, expressao: antes + depois, recuo: depois.length, concluido: false, erro: false });
}
