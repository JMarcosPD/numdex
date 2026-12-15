// calculo.js — matemática e lógica das teclas. NÃO mexe no DOM (por isso dá para
// testar em testes.html e no Node).
//
// Duas partes:
//   1. avaliar(expressao)          -> calcula com math.js (frações exatas, sem eval)
//   2. aplicarTecla(estado, tecla) -> "o que acontece quando aperto esta tecla?"
//      Recebe o estado atual da calculadora e DEVOLVE um estado novo (sem alterar o antigo).
//      Assim a tela só precisa desenhar o estado que recebe (ver ui.js).

// math.js vem de <script src="vendor/math.min.js"> e fica em globalThis.math.
const mat = globalThis.math.create();
// "Fraction": todo número digitado vira fração exata. Assim 1/3 + 1/6 = 1/2
// (com números comuns do JS daria 0.5000000000000001) e 0.1 + 0.2 = 3/10.
mat.config({ number: "Fraction" });

// Segurança: o math.js tem funções que mexem no próprio interpretador. Nossa entrada
// só vem das teclas, mas travamos mesmo assim (recomendação oficial da biblioteca).
// Guardamos o evaluate ANTES de bloqueá-lo: a versão exposta passa a lançar erro,
// mas esta referência continua funcionando.
const calcular = mat.evaluate;
const bloqueada = () => {
  throw new Error("função desativada");
};
mat.import(
  { import: bloqueada, createUnit: bloqueada, evaluate: bloqueada, parse: bloqueada, simplify: bloqueada, derivative: bloqueada },
  { override: true },
);

const OPERADORES = ["+", "−", "×", "÷"];
const ehOperador = (c) => OPERADORES.includes(c);
const ehDigito = (c) => c !== undefined && c >= "0" && c <= "9";
const LIMITE_EXPRESSAO = 60;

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
 * Fração exata -> decimal arredondado, no formato de máquina ("0.3333333333").
 * Usa BigInt (inteiros sem limite de tamanho): com números comuns, 1/3 de um número enorme
 * perderia dígitos. A conta é uma "divisão longa": multiplica por 10^casas e divide.
 */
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

  // Arredonda "meio para cima": (2·n·10^casas + d) ÷ (2·d) é o mesmo que somar 0,5 e truncar.
  const escala = 10n ** BigInt(casas);
  const digitos = ((2n * n * escala + d) / (2n * d)).toString().padStart(casas + 1, "0");
  const parteInteira = casas ? digitos.slice(0, -casas) : digitos;
  const parteDecimal = casas ? digitos.slice(-casas).replace(/0+$/, "") : "";
  const texto = parteDecimal ? `${parteInteira}.${parteDecimal}` : parteInteira;
  return negativo && texto !== "0" ? "-" + texto : texto;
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
 * Calcula uma expressão como "1/3 + 1/6" (aceita × ÷ − π √ e vírgula decimal).
 * Devolve { decimal, fracao, continuar } ou { erro: true }, tudo no formato de máquina:
 *   decimal   -> "0.3333333333" (arredondado para caber no LCD)
 *   fracao    -> "1/3", ou null se o resultado não é uma fração (inteiro ou irracional)
 *   continuar -> forma EXATA para reaproveitar o resultado numa nova conta ("1/3")
 */
export function avaliar(expressao) {
  let texto = expressao
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
    .replace(/,/g, ".");

  // Fecha parênteses esquecidos: "(1+2" vira "(1+2)"
  const abertos = (texto.match(/\(/g) || []).length - (texto.match(/\)/g) || []).length;
  texto += ")".repeat(Math.max(0, abertos));

  let valor;
  try {
    valor = calcular(texto);
  } catch {
    return { erro: true };   // divisão por zero, sintaxe inválida, etc.
  }

  const tipo = mat.typeOf(valor);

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
  return { ...estado, resultado: numero || (estado.expressao ? estado.resultado : "0"), fracao: null };
}

export function aplicarTecla(estadoAntigo, tecla) {
  if (tecla === "C") return estadoInicial();

  let estado = estadoAntigo;

  // Depois de um erro, qualquer tecla recomeça do zero.
  if (estado.erro) estado = estadoInicial();

  if (tecla === "=") {
    if (!estado.expressao || estado.concluido) return estado;
    const r = avaliar(estado.expressao);
    if (r.erro) return { ...estado, resultado: "ERRO", fracao: null, erro: true, concluido: true };
    return { ...estado, resultado: r.decimal, fracao: r.fracao, continuar: r.continuar, concluido: true };
  }

  // Depois de "=": operador continua a partir do resultado; qualquer outra coisa recomeça.
  let expressao = estado.expressao;
  if (estado.concluido) {
    if (tecla === "⌫") {
      // Volta a editar a mesma conta (sem apagar nada).
      return comNumeroAoVivo({ ...estado, concluido: false });
    }
    expressao = ehOperador(tecla) ? estado.continuar.replace(/-/g, "−") : "";
  }

  const ultimo = expressao.slice(-1);
  const antepenultimo = expressao.slice(-2, -1);

  if (tecla === "⌫") {
    expressao = expressao.slice(0, -1);
  } else if (expressao.length >= LIMITE_EXPRESSAO) {
    return estado;   // conta longa demais: ignora
  } else if (ehDigito(tecla)) {
    if (ultimo === ")") expressao += "×";            // (2)3 -> (2)×3
    expressao += tecla;
  } else if (tecla === ".") {
    if (ultimoNumero(expressao).includes(".")) return estado;   // 1.2.3 não existe
    if (!ultimoNumero(expressao)) {
      if (ultimo === ")") expressao += "×";
      expressao += "0";                              // ".5" vira "0.5"
    }
    expressao += ".";
  } else if (tecla === "(") {
    if (ehDigito(ultimo) || ultimo === "." || ultimo === ")") expressao += "×";
    expressao += "(";
  } else if (tecla === ")") {
    const abertos = (expressao.match(/\(/g) || []).length - (expressao.match(/\)/g) || []).length;
    if (abertos <= 0 || ehOperador(ultimo) || ultimo === "(" || ultimo === "") return estado;
    expressao += ")";
  } else if (ehOperador(tecla)) {
    if (ultimo === ".") expressao = expressao.slice(0, -1);       // "5." + -> "5+"
    const base = expressao.slice(-1);
    if (expressao === "" || base === "(") {
      if (tecla !== "−") return estado;              // só o menos pode abrir (número negativo)
      expressao += tecla;
    } else if (ehOperador(base)) {
      // Trocar de operador: "5+" e depois "×" -> "5×". Não deixa sobrar só um operador solto.
      if (expressao.length === 1 || antepenultimo === "(") {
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
