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

// ---------------------------------------------------------------- avaliar

/** O denominador só tem fatores 2 e 5? Então a fração vira decimal exato (3/10 = 0.3). */
function decimalExato(denominador) {
  let d = Number(denominador);
  while (d % 2 === 0) d /= 2;
  while (d % 5 === 0) d /= 5;
  return d === 1;
}

/**
 * Calcula uma expressão como "1/3 + 1/6" (aceita × ÷ − π √ e vírgula decimal).
 * Devolve { texto, fracao, continuar } ou { erro: true }:
 *   texto     -> o que aparece no LCD ("½", "5/6", "0.3", "7")
 *   fracao    -> true se é uma fração não inteira (acende o indicador FRAC)
 *   continuar -> forma segura de reaproveitar o resultado numa nova conta ("1/2")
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
    if (!forma.includes("/")) return { texto: forma, fracao: false, continuar: forma };

    if (/[.,]/.test(expressao) && decimalExato(valor.d)) {
      // O usuário digitou decimais (0.1 + 0.2): mostra decimal (0.3), não 3/10.
      const decimal = String(valor);
      return { texto: decimal, fracao: false, continuar: forma };
    }
    const negativo = forma.startsWith("-");
    const simples = FRACOES_SIMPLES[negativo ? forma.slice(1) : forma];
    const exibida = simples ?? forma;
    return { texto: negativo && simples ? "-" + exibida : exibida, fracao: true, continuar: forma };
  }

  if (tipo === "number" && Number.isFinite(valor)) {
    const decimal = mat.format(valor, { precision: 10 });   // 1.414213562
    return { texto: decimal, fracao: false, continuar: decimal };
  }

  return { erro: true };
}

// ---------------------------------------------------------------- teclas

export function estadoInicial() {
  return {
    expressao: "",     // o que foi digitado, no formato de exibição ("1/3 + 1/6" sem espaços)
    resultado: "0",    // número do LCD grande
    fracao: false,     // indicador FRAC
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
  return { ...estado, resultado: numero || (estado.expressao ? estado.resultado : "0"), fracao: false };
}

export function aplicarTecla(estadoAntigo, tecla) {
  if (tecla === "C") return estadoInicial();

  let estado = estadoAntigo;

  // Depois de um erro, qualquer tecla recomeça do zero.
  if (estado.erro) estado = estadoInicial();

  if (tecla === "=") {
    if (!estado.expressao || estado.concluido) return estado;
    const r = avaliar(estado.expressao);
    if (r.erro) return { ...estado, resultado: "ERRO", fracao: false, erro: true, concluido: true };
    return { ...estado, resultado: r.texto, fracao: r.fracao, continuar: r.continuar, concluido: true };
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
