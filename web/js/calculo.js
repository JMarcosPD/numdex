// calculo.js — matemática e lógica das teclas. NÃO mexe no DOM (por isso dá para
// testar em testes.html e no Node).
//
// Duas partes:
//   1. avaliar(expressao, angulo)  -> calcula com math.js (frações exatas ou científica, sem eval)
//   2. aplicarTecla(estado, tecla) -> "o que acontece quando aperto esta tecla?"
//      Recebe o estado atual da calculadora e DEVOLVE um estado novo (sem alterar o antigo).
//      Assim a tela só precisa desenhar o estado que recebe (ver ui.js).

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

/** A expressão termina num valor completo (número, ")", π, e, ², ⁻¹, !)? */
const fechaValor = (c) => c === ")" || c === "π" || c === "e" || c === "²" || c === "¹" || c === "!";
const terminaEmValor = (c) => ehDigito(c) || c === "." || fechaValor(c);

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

/** "1234.5÷3" -> "1.234,5 ÷ 3" (espaços em volta dos operadores e números no formato brasileiro). */
export function formatarExpressao(expressao) {
  return expressao
    .replace(/\d+\.?\d*/g, formatarNumero)
    .replace(/([+−×÷])/g, " $1 ")
    .trim();
}

// ---------------------------------------------------------------- avaliar

/**
 * Expressão das teclas -> texto que o math.js entende. A ordem importa: os símbolos de
 * vários caracteres (sin⁻¹, ⁻¹) são trocados antes dos menores que fazem parte deles.
 */
function paraMathjs(expressao) {
  return expressao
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
    resultado: "0",    // número do LCD grande, em decimal no formato de máquina ("0.5")
    fracao: null,      // o mesmo resultado como fração ("1/2"), ou null se não há fração
    casas: null,       // casas decimais escolhidas nos botões −,0 / +,0 (null = automático)
    angulo: "DEG",     // sin/cos/tan em graus ("DEG") ou radianos ("RAD"); ui.js copia do ⚙
    concluido: false,  // true logo depois de "=" (a próxima tecla decide se recomeça)
    erro: false,
    continuar: "",     // resultado em forma reaproveitável numa nova conta
  };
}

/** Último número digitado em "3+12.5" -> "12.5" ("" se a expressão termina em operador). */
function ultimoNumero(expressao) {
  return expressao.match(/[0-9.]*$/)[0];
}

/** Resultado "ao vivo": mostra o número que está sendo digitado. */
function comNumeroAoVivo(estado) {
  const numero = ultimoNumero(estado.expressao);
  return { ...estado, resultado: numero || (estado.expressao ? estado.resultado : "0"), fracao: null, casas: null };
}

export function aplicarTecla(estadoAntigo, tecla) {
  if (tecla === "C") return estadoInicial();

  let estado = estadoAntigo;

  // Depois de um erro, qualquer tecla recomeça do zero.
  if (estado.erro) estado = estadoInicial();

  if (tecla === "=") {
    if (!estado.expressao || estado.concluido) return estado;
    const r = avaliar(estado.expressao, estado.angulo);
    if (r.erro) return { ...estado, resultado: "ERRO", fracao: null, casas: null, erro: true, concluido: true };
    return { ...estado, resultado: r.decimal, fracao: r.fracao, casas: null, continuar: r.continuar, concluido: true };
  }

  // Depois de "=": operador continua a partir do resultado; qualquer outra coisa recomeça.
  let expressao = estado.expressao;
  if (estado.concluido) {
    if (tecla === "⌫") {
      // Volta a editar a mesma conta (sem apagar nada).
      return comNumeroAoVivo({ ...estado, concluido: false });
    }
    // Operador, ^ ou pós-fixo (², ⁻¹, !) continuam a partir do resultado: 5 = ² -> 5².
    // Para ^ e pós-fixos, uma fração ou negativo vai entre parênteses: (2/3)² e não 2/3²
    // (que seria 2/9, porque a potência vem antes da divisão).
    const continua = ehOperador(tecla) || tecla === "^" || POSFIXOS.includes(tecla);
    const anterior = estado.continuar.replace(/-/g, "−");
    const simples = /^[\d.]+$/.test(estado.continuar);
    expressao = !continua ? "" : ehOperador(tecla) || simples ? anterior : `(${anterior})`;
  }

  const ultimo = expressao.slice(-1);
  const antepenultimo = expressao.slice(-2, -1);

  if (tecla === "⌫") {
    // apaga o último pedaço inteiro ("sin(", "⁻¹") ou um caractere
    const pedaco = PEDACOS.find((p) => expressao.endsWith(p));
    expressao = expressao.slice(0, -(pedaco?.length ?? 1));
  } else if (expressao.length >= LIMITE_EXPRESSAO) {
    return estado;   // conta longa demais: ignora
  } else if (ehDigito(tecla)) {
    if (fechaValor(ultimo)) expressao += "×";        // (2)3 -> (2)×3, π2 -> π×2, 5²3 -> 5²×3
    expressao += tecla;
  } else if (tecla === ".") {
    if (ultimoNumero(expressao).includes(".")) return estado;   // 1.2.3 não existe
    if (!ultimoNumero(expressao)) {
      if (fechaValor(ultimo)) expressao += "×";
      expressao += "0";                              // ".5" vira "0.5"
    }
    expressao += ".";
  } else if (tecla === "(" || FUNCOES.includes(tecla) || CONSTANTES.includes(tecla)) {
    // Multiplicação implícita: 2( -> 2×(, 2sin( -> 2×sin(, 2π -> 2×π
    if (terminaEmValor(ultimo)) expressao += "×";
    expressao += tecla;
  } else if (tecla === "^" || POSFIXOS.includes(tecla)) {
    // Só depois de um valor: "^" e "²" soltos no começo, depois de um operador ou de "(" não existem.
    if (!terminaEmValor(ultimo)) return estado;
    if (ultimo === ".") expressao = expressao.slice(0, -1);       // "5." ² -> "5²"
    expressao += tecla;
  } else if (tecla === ")") {
    const abertos = (expressao.match(/\(/g) || []).length - (expressao.match(/\)/g) || []).length;
    if (abertos <= 0 || ehOperador(ultimo) || ultimo === "(" || ultimo === "^" || ultimo === "") return estado;
    expressao += ")";
  } else if (ehOperador(tecla)) {
    if (ultimo === ".") expressao = expressao.slice(0, -1);       // "5." + -> "5+"
    const base = expressao.slice(-1);
    if (expressao === "" || base === "(" || base === "^") {
      if (tecla !== "−") return estado;              // só o menos pode abrir (número negativo): (−2, 2^−1
      expressao += tecla;
    } else if (ehOperador(base)) {
      // Trocar de operador: "5+" e depois "×" -> "5×". Não deixa sobrar só um operador solto.
      if (expressao.length === 1 || antepenultimo === "(" || antepenultimo === "^") {
        if (tecla !== "−") return estado;
      }
      expressao = expressao.slice(0, -1) + tecla;
    } else {
      expressao += tecla;
    }
  } else {
    return estado;   // tecla desconhecida
  }

  return comNumeroAoVivo({ ...estado, expressao, concluido: false, erro: false });
}
